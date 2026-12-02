package parser

import (
	"fmt"
	"io"
	"regexp"
	"strings"

	"locfin/internal/models"
	"locfin/internal/parser/extractor"
)

type UnionSavingsPDFParser struct{}

func init() { DefaultRegistry.Register(&UnionSavingsPDFParser{}) }

func (p *UnionSavingsPDFParser) ID() string   { return "union_savings_pdf_v1" }
func (p *UnionSavingsPDFParser) Name() string { return "Union Bank of India Savings Account (PDF)" }
func (p *UnionSavingsPDFParser) SupportedTypes() []StatementType {
	return []StatementType{TypeSavingsPDF}
}

func (p *UnionSavingsPDFParser) CanParse(filename string, sample []byte) (float64, string, models.AccountType) {
	name := strings.ToUpper(filename)
	content := strings.ToUpper(strings.Join(strings.Fields(string(sample)), " "))
	isPDF := strings.HasSuffix(name, ".PDF") || strings.HasPrefix(string(sample), "%PDF")
	hasSignedTable := containsAllBankTerms(content, []string{"STATEMENT DETAILS", "DATE", "TRANSACTION ID", "REMARKS", "AMOUNT", "BALANCE"})
	hasSeparateTable := containsAllBankTerms(content, []string{"DATE", "TRANSACTION", "REMARKS", "DEBIT", "CREDIT", "BALANCE"})
	hasTable := hasBankHistoryTableText(content, unionSavingsProfile.description) || hasSignedTable || hasSeparateTable
	if !isPDF || isInvestmentStatement(string(sample)) || strings.Contains(name, "_CC") || strings.Contains(content, "TOTAL AMOUNT DUE") || strings.Contains(content, "CREDIT CARD") && !hasTable {
		return 0, "", models.AccountTypeSavings
	}
	confidence := 0.0
	if strings.Contains(name, "UNION") || strings.Contains(content, "UNION BANK") || strings.Contains(content, "UBIN") {
		confidence += 0.55
	}
	if strings.Contains(content, "DETAILS OF STATEMENT") && strings.Contains(content, "WITHDRAWAL") && strings.Contains(content, "DEPOSIT") || hasSignedTable || confidence > 0 && hasSeparateTable {
		confidence += 0.4
	}
	return confidence, "Union Bank of India", models.AccountTypeSavings
}

var unionSavingsProfile = bankHistoryProfile{
	bankName:       "Union Bank of India",
	accountType:    models.AccountTypeSavings,
	formatName:     "PDF",
	identityTerm:   "UBIN",
	identityTerms:  []string{"UBIN", "UNION BANK OF INDIA", "UNION BANK"},
	statementTerm:  "DETAILS OF STATEMENT",
	statementTerms: []string{"DETAILS OF STATEMENT", "STATEMENT OF ACCOUNT", "ACCOUNT STATEMENT"},
	recognition:    []string{"DATE", "WITHDRAWAL", "DEPOSIT", "BALANCE"},
	dateHeaders:    []string{"TRANSACTION DATE", "DATE"},
	description:    []string{"TRANSACTION REMARKS", "PARTICULARS", "NARRATION"},
	debitHeaders:   []string{"WITHDRAWAL", "DEBIT"},
	creditHeaders:  []string{"DEPOSIT", "CREDIT"},
	balanceHeaders: []string{"BALANCE"},
	reference:      []string{"CHQ NUM", "CHEQUE NUMBER", "CHEQUE NO", "REFERENCE"},
	accountPattern: regexp.MustCompile(`(?i)(?:account\s*(?:number|no\.?)|a/c\s*(?:number|no\.?))\s*:?\s*([0-9X*]{8,20})\b`),
	periodPattern:  regexp.MustCompile(`(?i)(?:period\s+from|statement\s+period)\s*:?\s*(\d{2}[./-]\d{2}[./-]\d{2,4})\s*(?:to|-)\s*(\d{2}[./-]\d{2}[./-]\d{2,4})`),
	openingPattern: regexp.MustCompile(`(?i)opening\s+balance\s*:?\s*([0-9][0-9,]*(?:\.\d{2})?)\s*(CR|DR)?`),
	closingPattern: regexp.MustCompile(`(?i)closing\s+balance\s*:?\s*([0-9][0-9,]*(?:\.\d{2})?)\s*(CR|DR)?`),
	debitTotal:     regexp.MustCompile(`(?i)total\s+debits\s*:?\s*([0-9][0-9,]*(?:\.\d{2})?)`),
	creditTotal:    regexp.MustCompile(`(?i)total\s+credits\s*:?\s*([0-9][0-9,]*(?:\.\d{2})?)`),
	stopPattern:    regexp.MustCompile(`(?i)^\s*(?:total\s+debits|closing\s+balance|linked\s+casa|end\s+of\s+statement)\b`),
}

func (p *UnionSavingsPDFParser) Parse(r io.Reader, opts ParseOptions) ([]ParsedTransaction, StatementMeta, error) {
	rows, err := extractor.ExtractPDFPositionalRows(r, opts.Password)
	if err != nil {
		return nil, StatementMeta{}, fmt.Errorf("failed to extract Union Bank of India statement: %w", err)
	}
	return parseUnionSavingsRows(rows)
}

var unionSignedMoney = regexp.MustCompile(`(?i)^\s*([0-9][0-9,]*(?:\.\d{2})?)\s*\(\s*(DR|CR)\s*\)\s*$`)

// New retail exports have centered headings and one signed amount column.
// Map that table to the existing history schema so both layouts use the same
// date validation, narration cleaning, account identity and reconciliation.
func parseUnionSavingsRows(rows []extractor.PositionalRow) ([]ParsedTransaction, StatementMeta, error) {
	rows, separateHeader := normalizeUnionSeparateAmountHeaders(rows)
	var normalized []extractor.PositionalRow
	var dateEnd, referenceEnd, remarksEnd, amountEnd float64
	active, found := false, false
	page := 0
	for _, row := range rows {
		if row.Page != page {
			// Page furniture precedes the repeated table heading and must not
			// be interpreted using the previous page's financial columns.
			active, page = false, row.Page
		}
		date, reference, remarks, amount, balance := -1.0, -1.0, -1.0, -1.0, -1.0
		refEnd := 0.0
		for _, el := range row.Elements {
			label := strings.ToUpper(strings.Join(strings.Fields(el.S), " "))
			switch {
			case label == "DATE":
				if date >= 0 {
					return nil, StatementMeta{}, fmt.Errorf("Union statement has ambiguous date headings")
				}
				date = el.X
			case label == "TRANSACTION ID":
				if reference >= 0 {
					return nil, StatementMeta{}, fmt.Errorf("Union statement has ambiguous reference headings")
				}
				reference, refEnd = el.X, el.EndX
			case label == "REMARKS":
				if remarks >= 0 {
					return nil, StatementMeta{}, fmt.Errorf("Union statement has ambiguous remarks headings")
				}
				remarks = el.X
			case strings.HasPrefix(label, "AMOUNT(") || strings.HasPrefix(label, "AMOUNT ("):
				if amount >= 0 {
					return nil, StatementMeta{}, fmt.Errorf("Union statement has ambiguous amount headings")
				}
				amount = el.X
			case strings.HasPrefix(label, "BALANCE(") || strings.HasPrefix(label, "BALANCE ("):
				if balance >= 0 {
					return nil, StatementMeta{}, fmt.Errorf("Union statement has ambiguous balance headings")
				}
				balance = el.X
			}
		}
		if date >= 0 && reference > date && remarks > reference && amount > remarks && balance > amount {
			dateEnd = (date + reference) / 2
			// The reference heading ends at the left edge of the remarks cell;
			// its centered Remarks label is far to the right of short narrations.
			referenceEnd = refEnd
			if referenceEnd <= reference || referenceEnd >= remarks {
				referenceEnd = reference + (remarks-reference)/3
			}
			remarksEnd, amountEnd = (remarks+amount)/2, (amount+balance)/2
			active, found = true, true
			normalized = append(normalized, extractor.PositionalRow{Page: row.Page, Y: row.Y, Elements: []extractor.PositionalElement{
				{X: 0, S: "Date"}, {X: 100, S: "Particulars"}, {X: 200, S: "Reference"},
				{X: 300, S: "Withdrawal"}, {X: 400, S: "Deposit"}, {X: 500, S: "Balance"},
			}})
			continue
		}
		if !active {
			if found && len(row.Elements) > 0 && row.Elements[0].X < dateEnd && bankHistoryDatePrefix.MatchString(strings.TrimSpace(row.Elements[0].S)) {
				return nil, StatementMeta{}, fmt.Errorf("Union statement contains a transaction before its page table heading")
			}
			normalized = append(normalized, row)
			continue
		}
		converted := extractor.PositionalRow{Page: row.Page, Y: row.Y}
		for _, el := range row.Elements {
			switch {
			case el.X < dateEnd:
				el.X = 0
			case el.X < referenceEnd:
				el.X = 200
			case el.X < remarksEnd:
				el.X = 100
			default:
				match := unionSignedMoney.FindStringSubmatch(el.S)
				if el.X < amountEnd {
					// Missing or unknown direction must fail rather than guessing
					// from narration or silently omitting a dated transaction.
					if len(match) != 3 {
						return nil, StatementMeta{}, fmt.Errorf("Union statement contains an amount without a valid (Dr)/(Cr) marker")
					}
					el.X, el.S = 300, match[1]
					if strings.EqualFold(match[2], "CR") {
						el.X = 400
					}
				} else {
					el.X = 500
					if len(match) == 3 {
						el.S = match[1] + " " + strings.ToUpper(match[2])
					}
				}
			}
			el.EndX = 0
			converted.Elements = append(converted.Elements, el)
		}
		normalized = append(normalized, converted)
	}
	profile := unionSavingsProfile
	if found || separateHeader >= 0 {
		profile.statementTerms = append([]string{"STATEMENT DETAILS"}, profile.statementTerms...)
	}
	if separateHeader >= 0 {
		var err error
		normalized, err = normalizeUnionSeparateAmounts(normalized, separateHeader, profile)
		if err != nil {
			return nil, StatementMeta{}, err
		}
		// The retail title can be artwork or split during PDF extraction.
		// Accept the labeled savings-account preamble and the recognized table
		// in its place. The shared parser still checks bank identity.
		preamble := rows[:separateHeader]
		if strings.Contains(strings.ToUpper(strings.Join(strings.Fields(bankHistoryDocumentText(preamble)), " ")), "SAVINGS ACCOUNT") {
			for _, row := range preamble {
				if profile.accountPattern.MatchString(bankHistoryRowText(row)) {
					profile.statementTerm, profile.statementTerms = "", nil
					break
				}
			}
		}
	}
	return parseBankHistoryRows(normalized, profile)
}

// Separate debit and credit columns can still carry parenthesized direction
// markers. Check them against the column and retain the balance sign.
func normalizeUnionSeparateAmounts(rows []extractor.PositionalRow, firstHeader int, profile bankHistoryProfile) ([]extractor.PositionalRow, error) {
	var columns bankHistoryColumns
	active := false
	for i := firstHeader; i < len(rows); i++ {
		row := rows[i]
		if header, ok := discoverBankHistoryColumns(row, profile); ok {
			columns, active = header, true
			continue
		}
		if profile.stopPattern.MatchString(bankHistoryRowText(row)) {
			active = false
		}
		if !active {
			continue
		}
		debitStart, creditStart := bankHistoryColumnBounds(columns.debit, columns)
		_, balanceStart := bankHistoryColumnBounds(columns.credit, columns)
		copied := false
		for j, el := range row.Elements {
			if el.X < debitStart {
				continue
			}
			match := unionSignedMoney.FindStringSubmatch(el.S)
			if match == nil {
				continue
			}
			direction := strings.ToUpper(match[2])
			switch {
			case el.X >= balanceStart:
				el.S = match[1] + " " + direction
			case el.X < creditStart && direction == "DR", el.X >= creditStart && direction == "CR":
				el.S = match[1]
			default:
				return nil, fmt.Errorf("Union statement amount direction conflicts with its debit or credit column on page %d", row.Page)
			}
			if !copied {
				row.Elements = append([]extractor.PositionalElement(nil), row.Elements...)
				copied = true
			}
			row.Elements[j] = el
		}
		rows[i] = row
	}
	return rows, nil
}

// Retail PDFs can wrap Debit Amount and Credit Amount onto separate baselines.
// Resolve the complete heading before the single signed-amount adapter sees two
// bare "Amount(...)" fragments. Keep this format-specific normalization here;
// transaction validation and balance reconciliation remain in the shared parser.
func normalizeUnionSeparateAmountHeaders(rows []extractor.PositionalRow) ([]extractor.PositionalRow, int) {
	firstHeader := -1
	out := make([]extractor.PositionalRow, 0, len(rows))
	for i := 0; i < len(rows); i++ {
		matchedEnd := -1
		var matchedHeader extractor.PositionalRow
		for end := i; end < len(rows) && end < i+3; end++ {
			if rows[end].Page != rows[i].Page || absFloat(rows[end].Y-rows[i].Y) > 24 {
				break
			}
			if header, ok := unionSeparateAmountHeader(rows[i : end+1]); ok {
				// Consume trailing Amount/Id fragments too, even when the
				// directional labels already form a complete heading.
				matchedHeader, matchedEnd = header, end
			}
		}
		if matchedEnd >= 0 {
			if firstHeader < 0 {
				firstHeader = len(out)
			}
			out = append(out, matchedHeader)
			i = matchedEnd
		} else {
			out = append(out, rows[i])
		}
	}
	return out, firstHeader
}

func unionSeparateAmountHeader(rows []extractor.PositionalRow) (extractor.PositionalRow, bool) {
	positions := map[string]extractor.PositionalElement{}
	for _, row := range rows {
		for _, el := range row.Elements {
			label := strings.ToUpper(strings.Join(strings.Fields(el.S), " "))
			key := ""
			switch {
			case label == "DATE":
				key = "Date"
			case label == "TRANSACTION" || label == "TRANSACTION ID":
				key = "Reference"
			case label == "REMARKS":
				key = "Particulars"
			case label == "DEBIT" || strings.HasPrefix(label, "DEBIT AMOUNT"):
				key = "Withdrawal"
			case label == "CREDIT" || strings.HasPrefix(label, "CREDIT AMOUNT"):
				key = "Deposit"
			case label == "BALANCE" || strings.HasPrefix(label, "BALANCE(") || strings.HasPrefix(label, "BALANCE ("):
				key = "Balance"
			case label == "ID" || label == "AMOUNT" || strings.HasPrefix(label, "AMOUNT(") || strings.HasPrefix(label, "AMOUNT (") || label == "(" || label == ")" || label == "₹" || label == "INR":
				// Wrapped suffixes do not create additional financial columns.
				continue
			default:
				// Never absorb account details or transaction content as headings.
				return extractor.PositionalRow{}, false
			}
			if _, duplicate := positions[key]; duplicate {
				return extractor.PositionalRow{}, false
			}
			positions[key] = el
		}
	}
	labels := []string{"Date", "Reference", "Particulars", "Withdrawal", "Deposit", "Balance"}
	previous := -1.0
	for _, label := range labels {
		el, ok := positions[label]
		if !ok || el.X <= previous {
			return extractor.PositionalRow{}, false
		}
		previous = el.X
	}
	// Remarks is centered over a wide cell. Use the reference heading's right
	// edge as the boundary, as the signed-amount layout does, so short remarks
	// near the cell's left edge do not become part of the transaction reference.
	ref, remarks := positions["Reference"], positions["Particulars"]
	boundary := ref.EndX
	if boundary <= ref.X || boundary >= remarks.X {
		boundary = ref.X + (remarks.X-ref.X)/3
	}
	remarks.X = 2*boundary - ref.X
	if remarks.X >= positions["Withdrawal"].X {
		return extractor.PositionalRow{}, false
	}
	positions["Particulars"] = remarks
	header := extractor.PositionalRow{Page: rows[0].Page, Y: rows[0].Y}
	for _, label := range labels {
		el := positions[label]
		el.S, el.EndX = label, 0
		header.Elements = append(header.Elements, el)
	}
	return header, true
}
