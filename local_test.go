package main

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestVerifiedBackupAndRestore(t *testing.T) {
	dir := t.TempDir()
	a := open(filepath.Join(dir, "main.db"))
	defer a.db.Close()
	s := fixture()
	s.Version = 8
	s.post(current, "Sale", "Receivables", "Service revenue", 400)
	b, _ := json.Marshal(s)
	if _, e := a.db.Exec("INSERT INTO workspace VALUES(1,?)", string(b)); e != nil {
		t.Fatal(e)
	}
	dest := filepath.Join(dir, "archive", "copy.db")
	if e := a.backup(dest); e != nil {
		t.Fatal(e)
	}
	if a.backup(dest) == nil {
		t.Fatal("backup overwritten")
	}
	content, e := os.ReadFile(dest)
	if e != nil {
		t.Fatal(e)
	}
	restored := filepath.Join(dir, "recovery.db")
	if e = os.WriteFile(restored, content, 0600); e != nil {
		t.Fatal(e)
	}
	if e = verify(restored); e != nil {
		t.Fatal(e)
	}
	other := open(restored)
	defer other.db.Close()
	tx, e := other.db.Begin()
	if e != nil {
		t.Fatal(e)
	}
	defer tx.Rollback()
	v, e := load(tx)
	if e != nil || v.Version != 8 || len(v.Journal) != 1 || v.Journal[0].Amount != 400 {
		t.Fatal("restored data mismatch")
	}
}
func TestLocalAccess(t *testing.T) {
	a := open(":memory:")
	defer a.db.Close()
	h := routes(a)
	r := httptest.NewRequest("GET", "http://example.org/health", nil)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != 403 {
		t.Fatal(w.Code)
	}
	for i := 0; i < 7; i++ {
		r = httptest.NewRequest("POST", "http://127.0.0.1:8787/api", strings.NewReader(`{"Action":"login","Email":"nobody@example.org"}`))
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("X-ERP", "1")
		w = httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if i < 6 && w.Code != 401 || i == 6 && w.Code != 429 {
			t.Fatal(i, w.Code)
		}
	}
}
func TestProcureToStock(t *testing.T) {
	s := fixture()
	s.Roles["Staff"] = []string{"Stores"}
	check(t, &s, "staff", Request{Action: "purchase", Purchase: Purchase{SKU: "Kit", Vendor: "V", Quantity: 5, UnitPrice: 1000, Location: "HQ", Description: "Kit"}}, true)
	id := s.Orders[0].ID
	approve := Request{Action: "purchaseDecision", Name: "Approved", Target: id}
	check(t, &s, "staff", approve, false)
	check(t, &s, "owner", approve, true)
	receipt := Request{Action: "receive", Target: id, Movement: Movement{Lot: "L1", Reference: "R1", Quantity: 999}}
	check(t, &s, "staff", receipt, true)
	check(t, &s, "staff", receipt, false)
	if s.Movements[0].Quantity != 5 {
		t.Fatal("received wrong quantity")
	}
	move := Request{Action: "transfer", Movement: Movement{From: "HQ", To: "BLR", Quantity: 4, SKU: "Kit", Lot: "L1", Reference: "M1"}}
	check(t, &s, "staff", move, true)
	move.Movement.Reference = "M2"
	check(t, &s, "staff", move, false)
	s.Vendors = []VendorBill{{ID: "1", Vendor: "V", Amount: 5001}}
	link := Request{Action: "linkBill", Target: id, Name: "1"}
	check(t, &s, "owner", link, false)
	s.Vendors[0].Amount = 5000
	check(t, &s, "owner", link, true)
}
