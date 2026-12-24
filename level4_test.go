package main

import (
	"bytes"
	"context"
	"encoding/base32"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
)

func TestProtectedWorkspaceAndMFA(t *testing.T) {
	if otp(base32.StdEncoding.EncodeToString([]byte("12345678901234567890")), 1) != "287082" {
		t.Fatal("TOTP test vector")
	}
	a := open(":memory:")
	defer a.db.Close()
	const email = "test@example.org"
	const password = "test-secret-pass"
	var cookie *http.Cookie
	version := 0
	call := func(q Request, status int) map[string]any {
		t.Helper()
		q.Version = version
		b, _ := json.Marshal(q)
		r := httptest.NewRequest("POST", "http://127.0.0.1:8787/api", bytes.NewReader(b))
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("X-ERP", "1")
		if cookie != nil {
			r.AddCookie(cookie)
		}
		w := httptest.NewRecorder()
		routes(a).ServeHTTP(w, r)
		if w.Code != status {
			t.Fatalf("%s %d %s", q.Action, w.Code, w.Body.String())
		}
		var data map[string]any
		json.Unmarshal(w.Body.Bytes(), &data)
		if cs := w.Result().Cookies(); len(cs) > 0 {
			cookie = cs[0]
		}
		if v, ok := data["version"].(float64); ok {
			version = int(v)
		}
		return data
	}
	call(Request{Action: "setup", Email: email, Name: "Tester", Password: password}, 200)
	setup := call(Request{Action: "factorSetup"}, 200)
	secret := setup["secret"].(string)
	rec := setup["recovery"].(string)
	code := otp(secret, time.Now().Unix()/30)
	call(Request{Action: "enableMFA", Password: password, Secret: secret, Recovery: rec, Code: code}, 200)
	call(Request{Action: "logout"}, 200)
	login := Request{Action: "login", Email: email, Password: password}
	call(login, 401)
	login.Code = code
	call(login, 401)
	login.Code = rec
	if call(login, 200)["mfa"] != true {
		t.Fatal("factor absent")
	}
	call(Request{Action: "logout"}, 200)
	call(login, 401)
	var raw string
	if err := a.db.QueryRow("SELECT body FROM workspace").Scan(&raw); err != nil || !strings.HasPrefix(raw, marker) || strings.Contains(raw, email) || strings.Contains(raw, secret) {
		t.Fatal("unprotected data")
	}
	var s State
	if e := decodeWorkspace(raw, &s); e != nil || s.Factors[email].Secret != secret {
		t.Fatal("recovery failed")
	}
	if decodeWorkspace(raw[:len(raw)-12]+"AA==", &s) == nil {
		t.Fatal("corrupt ciphertext accepted")
	}
}
func TestContributions(t *testing.T) {
	r := PayRun{Base: 2000000, Rules: PayRules{Country: "IN", Region: "MP", Review: "test", PFMode: "12%", ESIMode: "Covered", PFWage: 1500000, EPSWage: 1500000, ESIWage: 2000000, PT: 10000}}
	if e := r.calculateContributions(); e != nil || r.Deductions != 205000 || r.Rules.PF != 180000 || r.Rules.EPS != 125000 || r.Rules.EmployerPF != 55000 || r.Rules.ESI != 15000 || r.Rules.EmployerESI != 65000 {
		t.Fatalf("%+v %v", r, e)
	}
	r.Rules.Country = "DE"
	if r.calculateContributions() == nil {
		t.Fatal("India deductions applied abroad")
	}
	r.Rules = PayRules{Country: "DE", Region: "Berlin", Review: "test", PFMode: "None", ESIMode: "None", Other: 10000}
	if e := r.calculateContributions(); e != nil || r.Deductions != 10000 {
		t.Fatal(e)
	}
}
func TestProductionAndCommerce(t *testing.T) {
	s := fixture()
	s.Roles["Staff"] = []string{"Stores"}
	run := func(user string, q Request, ok bool) { t.Helper(); check(t, &s, user, q, ok) }
	run("staff", Request{Action: "purchase", Purchase: Purchase{SKU: "A", Vendor: "V", Description: "Metal", UnitPrice: 500, Quantity: 4, Location: "HQ"}}, true)
	id := s.Orders[0].ID
	run("staff", Request{Action: "bid", Target: id, Bid: Bid{Vendor: "New", Rating: 5, Cost: 400}}, true)
	run("owner", Request{Action: "award", Target: id, Name: s.Bids[0].ID}, true)
	rc := Request{Action: "receive", Target: id, Amount: 2, Movement: Movement{Reference: "1", Lot: "L"}}
	run("owner", rc, true)
	rc.Movement.Reference = "2"
	rc.Amount = 3
	run("owner", rc, false)
	rc.Amount = 2
	run("owner", rc, true)
	run("staff", Request{Action: "recipe", Recipe: Recipe{SKU: "B", Description: "Kit", Parts: []Part{{"A", "L", 2}}}}, true)
	run("owner", Request{Action: "job", Target: s.Recipes[0].ID, Job: Job{Location: "HQ", Lot: "OUT", Due: "2026-12-30", Qty: 2}}, true)
	id = s.Jobs[0].ID
	run("staff", Request{Action: "produce", Target: id}, true)
	pass := Request{Action: "quality", Target: id, Name: "Passed", End: "checked"}
	run("staff", pass, false)
	run("owner", pass, true)
	run("owner", pass, false)
	if s.onhand("B", "OUT", "HQ") != 2 || s.onhand("A", "L", "HQ") != 0 {
		t.Fatal("material balance")
	}
	run("owner", Request{Action: "listing", Listing: Listing{Kind: "Product", Title: "Kit", SKU: "B", Location: "HQ", Lot: "OUT", Price: 12000}}, true)
	sale := Request{Action: "sale", Target: s.Catalog[0].ID, Name: "Buyer", Amount: 2}
	run("staff", sale, false)
	run("owner", sale, true)
	run("owner", sale, false)
	payment := Request{Action: "saleStatus", Target: s.Sales[0].ID, Name: "Paid", End: "bank1"}
	run("owner", payment, true)
	run("owner", payment, false)
	payment.Name = "Refunded"
	payment.End = "refund"
	run("owner", payment, true)
	run("owner", payment, false)
	if s.onhand("B", "OUT", "HQ") != 2 || s.Sales[0].Points != 0 {
		t.Fatal("stock or points")
	}
}
func TestVisitAndIntelligence(t *testing.T) {
	s := fixture()
	s.Roles["Staff"] = []string{"Field", "Sales"}
	s.Portals = map[string]string{"visitor": "d", "other": "other"}
	check(t, &s, "owner", Request{Action: "visit", Visit: Visit{DealID: "d", Employee: "staff", Kind: "Service", Title: "Fix", Address: "Office", Date: "2026-12-20", Stop: 1}}, true)
	work := Request{Action: "worksheet", Name: "In progress", Target: s.Visits[0].ID, Visit: Visit{Revision: 1, Notes: "Ready"}}
	check(t, &s, "staff", work, true)
	check(t, &s, "staff", work, false)
	work.Name = "Review"
	work.Visit.Revision = 2
	check(t, &s, "staff", work, true)
	approve := Request{Action: "customerReview", Target: work.Target, Name: "Signed", End: "Customer"}
	check(t, &s, "other", approve, false)
	check(t, &s, "visitor", approve, true)
	s.Deals[0].Owner = "owner"
	req := Request{Target: "d", Name: "Summary"}
	if _, e := s.prompt(req, "staff"); e == nil {
		t.Fatal("cross owner")
	}
	if _, e := s.prompt(req, "owner"); e != nil {
		t.Fatal(e)
	}
	check(t, &s, "owner", Request{Action: "pageDraft", Page: Page{Name: "team", Widgets: []Widget{{Label: "today", Source: "Open deals", Operation: "Count", Destination: "Sales"}}}}, true)
	check(t, &s, "staff", Request{Action: "pageStatus", Target: s.Pages[0].ID, Name: "Publish"}, false)
	check(t, &s, "owner", Request{Action: "pageStatus", Target: s.Pages[0].ID, Name: "Publish"}, true)
	if s.Pages[0].Status != "Published" {
		t.Fatal("publish")
	}
}
func TestLocalModel(t *testing.T) {
	if os.Getenv("ERP_MODEL_TEST") != "1" {
		t.Skip("requires local model")
	}
	result, e := localDraft(context.Background(), "Summarize in one sentence. Fictional customer Orion is waiting for a proposal.")
	if e != nil || strings.TrimSpace(result) == "" {
		t.Fatal(e)
	}
}
