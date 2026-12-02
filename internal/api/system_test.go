package api

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"locfin/internal/db"
	"locfin/internal/mcp"
	"locfin/internal/service"
	"locfin/internal/updater"
)

func TestReleaseEndpointsUnavailable(t *testing.T) {
	database, err := db.NewDB(filepath.Join(t.TempDir(), "ledger.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer database.Close()
	svc := service.NewTransactionService(database)
	for _, router := range []http.Handler{
		SetupRouter(database, svc, nil),
		SetupDesktopRouter(database, svc, nil, &testDesktopActions{}, mcp.NewManager(database)),
	} {
		for _, endpoint := range []struct{ method, path string }{
			{http.MethodGet, "/api/system/version?refresh=true"},
			{http.MethodPost, "/api/system/update"},
		} {
			response := httptest.NewRecorder()
			router.ServeHTTP(response, localTestRequest(endpoint.method, endpoint.path, nil))
			if response.Code != http.StatusNotFound {
				t.Errorf("%s %s returned %d, want 404", endpoint.method, endpoint.path, response.Code)
			}
		}
	}
}

func TestHealthCheckVersion(t *testing.T) {
	tempDir := t.TempDir()
	dbPath := filepath.Join(tempDir, "test.db")
	database, err := db.NewDB(dbPath)
	if err != nil {
		t.Fatalf("failed to init db: %v", err)
	}
	defer database.Close()

	svc := service.NewTransactionService(database)
	router := SetupRouter(database, svc, nil)

	req := localTestRequest(http.MethodGet, "/api/health", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d", w.Code)
	}

	var res map[string]interface{}
	if err := json.Unmarshal(w.Body.Bytes(), &res); err != nil {
		t.Fatalf("failed to parse json response: %v", err)
	}

	if res["version"] != updater.CurrentVersion {
		t.Errorf("expected health version %q, got %v", updater.CurrentVersion, res["version"])
	}
}
