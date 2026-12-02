package parser

import (
	"bytes"
	"fmt"
	"slices"
	"testing"

	"locfin/internal/models"
	"locfin/internal/parser/extractor"
)

func syntheticUnionSignedRows() []extractor.PositionalRow {
	return []extractor.PositionalRow{
		line(1, 700, "IFSC UBIN0123456"),
		line(1, 650, "Account Number: 123456789012345"),
		line(1, 550, "Statement Details"),
		line(1, 495, "Statement Period 01-10-2026 to 14-10-2026"),
		{Page: 1, Y: 447, Elements: []extractor.PositionalElement{
			{X: 39, S: "Date"}, {X: 77, S: "Transaction Id", EndX: 143}, {X: 265, S: "Remarks"}, {X: 439, S: "Amount("}, {X: 483, S: ")"}, {X: 510, S: "Balance("}, {X: 555, S: ")"},
		}},
		{Page: 1, Y: 424, Elements: []extractor.PositionalElement{
			{X: 26, S: "01-10-2026"}, {X: 85, S: "DEMO001"}, {X: 156, S: "UPI/DR/123456789012/EXAMPLE/example@upi"}, {X: 437, S: "100.00(Dr)"}, {X: 501, S: "900.00(Cr)"},
		}},
		{Page: 1, Y: 402, Elements: []extractor.PositionalElement{
			{X: 26, S: "03-10-2026"}, {X: 85, S: "DEMO002"}, {X: 156, S: "Example deposit"}, {X: 437, S: "250.00(Cr)"}, {X: 501, S: "1150.00(Cr)"},
		}},
	}
}

func TestUnionSignedAmountRejectsMalformedMoneyAndBalances(t *testing.T) {
	for _, tc := range []struct{ name, amount, balance string }{
		{"missing direction", "100.00", "900.00(Cr)"},
		{"unknown direction", "100.00(XX)", "900.00(Cr)"},
		{"zero amount", "0.00(Dr)", "900.00(Cr)"},
		{"malformed balance", "100.00(Dr)", "broken(Cr)"},
		{"inconsistent balance", "100.00(Dr)", "901.00(Cr)"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			rows := syntheticUnionSignedRows()
			rows[5].Elements[3].S, rows[5].Elements[4].S = tc.amount, tc.balance
			if _, _, err := parseUnionSavingsRows(rows); err == nil {
				t.Fatal("invalid statement accepted")
			}
		})
	}
}

func TestUnionSignedAmountOverdraftAndReverseOrder(t *testing.T) {
	rows := syntheticUnionSignedRows()
	rows[5].Elements[4].S = "100.00(Dr)"
	rows[6].Elements[4].S = "150.00(Cr)"
	rows[5], rows[6] = rows[6], rows[5]
	tx, meta, err := parseUnionSavingsRows(rows)
	if err != nil {
		t.Fatal(err)
	}
	if len(tx) != 2 || *tx[0].RunningBalance != -100 || meta.OpeningBalance != 0 || meta.ClosingBalance != 150 {
		t.Fatalf("overdraft/reverse order lost: %+v %+v", tx, meta)
	}
}

func TestUnionSignedAmountRepeatedHeadersAndWrappedRemarks(t *testing.T) {
	rows := syntheticUnionSignedRows()
	rows[5].Elements[2].S = "Example"
	continuation := extractor.PositionalRow{Page: 1, Y: 413, Elements: []extractor.PositionalElement{{X: 156, S: "wrapped remarks"}}}
	rows = slices.Insert(rows, 6, continuation)
	header := rows[4]
	header.Page = 2
	header.Elements = slices.Clone(header.Elements)
	rows[7].Page = 2
	for i := range header.Elements {
		header.Elements[i].X += 20
		header.Elements[i].EndX += 20
	}
	for i := range rows[7].Elements {
		rows[7].Elements[i].X += 20
	}
	rows = slices.Insert(rows, 7, header)
	tx, _, err := parseUnionSavingsRows(rows)
	if err != nil {
		t.Fatal(err)
	}
	if len(tx) != 2 || tx[0].RawNarration != "Example wrapped remarks" || tx[1].ReferenceNumber != "DEMO002" {
		t.Fatalf("page/continuation lost: %+v", tx)
	}
}

func TestUnionSignedAmountPageBannerBeforeRepeatedHeader(t *testing.T) {
	rows := syntheticUnionSignedRows()
	header := rows[4]
	header.Page = 2
	rows[6].Page = 2
	banner := extractor.PositionalRow{Page: 2, Y: 786, Elements: []extractor.PositionalElement{{X: 416, S: "Savings Account"}}}
	rows = slices.Insert(rows, 6, banner, header)
	tx, _, err := parseUnionSavingsRows(rows)
	if err != nil {
		t.Fatal(err)
	}
	if len(tx) != 2 || tx[1].ReferenceNumber != "DEMO002" {
		t.Fatalf("page banner lost transactions: %+v", tx)
	}
}

func TestUnionSignedAmountRejectsPageWithoutTableHeading(t *testing.T) {
	rows := syntheticUnionSignedRows()
	rows[6].Page = 2
	if _, _, err := parseUnionSavingsRows(rows); err == nil {
		t.Fatal("transaction on a page without a table heading was accepted")
	}
}

func TestUnionSignedAmountPDF(t *testing.T) {
	data := syntheticBaselinePDFWithFontSize(t, syntheticUnionSignedRows(), 4)
	p, _, _ := DefaultRegistry.Detect("DownloadStatement.pdf", data)
	if p == nil || p.ID() != "union_savings_pdf_v1" {
		t.Fatal("Union signed-amount PDF not detected")
	}
	tx, meta, err := p.Parse(bytes.NewReader(data), ParseOptions{})
	if err != nil {
		t.Fatal(err)
	}
	if len(tx) != 2 || tx[0].Amount != 100 || tx[0].TxType != models.TxTypeDebit || tx[1].Amount != 250 || tx[1].TxType != models.TxTypeCredit {
		t.Fatalf("incorrect transactions: %+v", tx)
	}
	if tx[0].ReferenceNumber != "DEMO001" || tx[0].RawNarration != "UPI/DR/123456789012/EXAMPLE/example@upi" {
		t.Fatalf("lost narration/reference: %+v", tx[0])
	}
	if meta.OpeningBalance != 1000 || meta.ClosingBalance != 1150 || meta.TotalDebits != 100 || meta.TotalCredits != 250 || meta.StartDate != "2026-10-01" || meta.EndDate != "2026-10-14" || meta.AccountNumber != "123456789012345" {
		t.Fatalf("incorrect metadata: %+v", meta)
	}
}

// Fabricated retail layout: two physical header lines, separate debit/credit
// columns, and a transaction ID before the remarks column.
func syntheticUnionSeparateAmountRows() []extractor.PositionalRow {
	return []extractor.PositionalRow{
		line(1, 620, "Union Bank of India"),
		line(1, 600, "Details of Statement"),
		line(1, 580, "Account Number: 123456789012345"),
		{Page: 1, Y: 520, Elements: []extractor.PositionalElement{
			{X: 100, EndX: 145, S: "Transaction"}, {X: 400, S: "Debit"}, {X: 480, S: "Credit"},
		}},
		{Page: 1, Y: 508, Elements: []extractor.PositionalElement{
			{X: 40, S: "Date"}, {X: 110, S: "Id"}, {X: 250, S: "Remarks"},
			{X: 390, S: "Amount(INR)"}, {X: 470, S: "Amount(INR)"}, {X: 560, S: "Balance(INR)"},
		}},
		{Page: 1, Y: 480, Elements: []extractor.PositionalElement{
			{X: 30, S: "01-10-2026"}, {X: 100, S: "DEMO001"}, {X: 155, S: "Example withdrawal"}, {X: 400, S: "100.00"}, {X: 560, S: "0.00"},
		}},
		{Page: 1, Y: 450, Elements: []extractor.PositionalElement{
			{X: 30, S: "02-10-2026"}, {X: 100, S: "DEMO002"}, {X: 155, S: "Example deposit"}, {X: 480, S: "250.00"}, {X: 560, S: "250.00"},
		}},
	}
}

func TestUnionSeparateAmountHeadings(t *testing.T) {
	for _, pdf := range []bool{false, true} {
		t.Run(fmt.Sprint("pdf=", pdf), func(t *testing.T) {
			rows := syntheticUnionSeparateAmountRows()
			var tx []ParsedTransaction
			var meta StatementMeta
			var err error
			if pdf {
				data := syntheticBaselinePDFWithFontSize(t, rows, 4)
				p, _, _ := DefaultRegistry.Detect("DownloadStatement.pdf", data)
				if p == nil || p.ID() != "union_savings_pdf_v1" {
					t.Fatal("Union separate-column PDF not detected")
				}
				tx, meta, err = p.Parse(bytes.NewReader(data), ParseOptions{})
			} else {
				tx, meta, err = parseUnionSavingsRows(rows)
			}
			if err != nil {
				t.Fatal(err)
			}
			if len(tx) != 2 || tx[0].Amount != 100 || tx[0].TxType != models.TxTypeDebit || tx[1].Amount != 250 || tx[1].TxType != models.TxTypeCredit {
				t.Fatalf("wrong transactions: %+v", tx)
			}
			if tx[0].ReferenceNumber != "DEMO001" || tx[0].RawNarration != "Example withdrawal" || *tx[0].RunningBalance != 0 || meta.OpeningBalance != 100 || meta.ClosingBalance != 250 || meta.AccountNumber != "123456789012345" {
				t.Fatalf("lost identity, narration or balances: %+v %+v", tx, meta)
			}
		})
	}
}

func TestUnionSeparateAmountRepeatedHeadersAndWrappedRemarks(t *testing.T) {
	rows := syntheticUnionSeparateAmountRows()
	rows[6].Page = 2
	rows = slices.Insert(rows, 6,
		extractor.PositionalRow{Page: 1, Y: 470, Elements: []extractor.PositionalElement{{X: 155, S: "continued remarks"}}},
		extractor.PositionalRow{Page: 2, Y: 620, Elements: []extractor.PositionalElement{{X: 400, S: "Savings Account"}}},
	)
	upper, lower := rows[3], rows[4]
	upper.Page, lower.Page = 2, 2
	rows = slices.Insert(rows, 8, upper, lower)
	tx, _, err := parseUnionSavingsRows(rows)
	if err != nil {
		t.Fatal(err)
	}
	if len(tx) != 2 || tx[0].RawNarration != "Example withdrawal continued remarks" || tx[1].ReferenceNumber != "DEMO002" {
		t.Fatalf("repeated headers corrupted rows: %+v", tx)
	}
}

func TestUnionSeparateAmountRejectsInvalidRows(t *testing.T) {
	for _, name := range []string{"both amounts", "bad balance", "duplicate debit heading", "cross-page heading", "distant heading"} {
		t.Run(name, func(t *testing.T) {
			rows := syntheticUnionSeparateAmountRows()
			switch name {
			case "both amounts":
				rows[5].Elements = append(rows[5].Elements, extractor.PositionalElement{X: 480, S: "25.00"})
			case "bad balance":
				rows[6].Elements[4].S = "999.00"
			case "duplicate debit heading":
				rows[3].Elements = append(rows[3].Elements, extractor.PositionalElement{X: 420, S: "Debit"})
			case "cross-page heading":
				rows[4].Page = 2
			case "distant heading":
				rows[3].Y = 570
			}
			if _, _, err := parseUnionSavingsRows(rows); err == nil {
				t.Fatal("ambiguous or contradictory statement accepted")
			}
		})
	}
}

func TestUnionSeparateAmountSingleLineHeader(t *testing.T) {
	rows := syntheticUnionSeparateAmountRows()
	rows[3].Elements = []extractor.PositionalElement{
		{X: 40, S: "Date"}, {X: 100, EndX: 145, S: "Transaction Id"}, {X: 250, S: "Remarks"},
		{X: 400, S: "Debit Amount(INR)"}, {X: 480, S: "Credit Amount(INR)"}, {X: 560, S: "Balance(INR)"},
	}
	rows = slices.Delete(rows, 4, 5)
	tx, _, err := parseUnionSavingsRows(rows)
	if err != nil || len(tx) != 2 {
		t.Fatalf("single-line header: %+v, %v", tx, err)
	}
}

func TestUnionSeparateAmountTrailingHeadingFragments(t *testing.T) {
	rows := syntheticUnionSeparateAmountRows()
	// Date/Remarks/Balance can share the first baseline with Debit/Credit,
	// leaving the two identical Amount labels entirely on the next baseline.
	rows[3].Elements = append(rows[3].Elements, rows[4].Elements[0], rows[4].Elements[2], rows[4].Elements[5])
	rows[4].Elements = []extractor.PositionalElement{rows[4].Elements[1], rows[4].Elements[3], rows[4].Elements[4]}
	tx, _, err := parseUnionSavingsRows(rows)
	if err != nil || len(tx) != 2 {
		t.Fatalf("trailing header fragments: %+v, %v", tx, err)
	}
}

func TestUnionSeparateAmountTitleFallback(t *testing.T) {
	for _, tc := range []struct {
		name, bank, title, account string
		wantError                  bool
	}{
		{"alternate title", "IFSC UBIN0123456", "Statement Details", "Account Number: 123456789012345", false},
		{"missing title text", "IFSC UBIN0123456", "Savings Account", "Account Number: 123456789012345", false},
		{"missing bank identity", "Other Bank", "Savings Account", "Account Number: 123456789012345", true},
		{"missing labeled account", "IFSC UBIN0123456", "Savings Account", "123456789012345", true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			rows := syntheticUnionSeparateAmountRows()
			rows[0], rows[1], rows[2] = line(1, 620, tc.bank), line(1, 600, tc.title), line(1, 580, tc.account)
			tx, meta, err := parseUnionSavingsRows(rows)
			if tc.wantError {
				if err == nil {
					t.Fatal("unverified statement accepted")
				}
				return
			}
			if err != nil || len(tx) != 2 || meta.AccountNumber != "123456789012345" {
				t.Fatalf("unexpected parse: count=%d account=%q err=%v", len(tx), meta.AccountNumber, err)
			}
		})
	}
}

func TestUnionSeparateAmountDirectionMarkers(t *testing.T) {
	rows := syntheticUnionSeparateAmountRows()
	rows[5].Elements[3].S = "100.00(Dr)"
	rows[5].Elements[4].S = "100.00(Dr)"
	rows[6].Elements[3].S = "250.00(Cr)"
	rows[6].Elements[4].S = "150.00(Cr)"
	tx, meta, err := parseUnionSavingsRows(rows)
	if err != nil {
		t.Fatal(err)
	}
	if len(tx) != 2 || tx[0].TxType != models.TxTypeDebit || tx[1].TxType != models.TxTypeCredit ||
		*tx[0].RunningBalance != -100 || *tx[1].RunningBalance != 150 || meta.OpeningBalance != 0 {
		t.Fatalf("unexpected transactions or balances: %+v %+v", tx, meta)
	}

	rows[5].Elements[3].S = "100.00(Cr)"
	if _, _, err := parseUnionSavingsRows(rows); err == nil {
		t.Fatal("accepted a credit marker in the debit column")
	}
}
