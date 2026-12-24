package main

import (
	"bytes"
	"net/http/httptest"
	"path/filepath"
	"testing"
	"time"
)

func TestLeaveAndPayrollCycle(t *testing.T) {
	s := fixture()
	check(t, &s, "hr", Request{Action: "planLeave", Email: "staff", Plan: LeavePlan{Start: "2026-11", Monthly: 2, Opening: 3, Carry: 1, Weekdays: true, Holidays: []string{"2026-12-14"}}}, true)
	paid := Request{Action: "leave", Name: "Paid", Start: "2026-12-11", End: "2026-12-15"}
	check(t, &s, "staff", paid, true)
	if b := s.balance("staff", "2026-12"); b.Reserved != 2 || b.Available != 5 {
		t.Fatal(b)
	}
	if b := s.balance("staff", "2027-01"); b.Available != 3 {
		t.Fatal(b)
	}
	check(t, &s, "staff", Request{Action: "leave", Name: "Paid", Start: "2027-01-01", End: "2027-01-15"}, false)
	check(t, &s, "hr", Request{Action: "Approved", Target: "staff", Start: paid.Start}, true)
	q := Request{Action: "payroll", PayRun: PayRun{Employee: "staff", Base: 3000000, Month: "2026-12", Divisor: 30, Rules: PayRules{Country: "IN", Region: "KA", PFMode: "None", ESIMode: "None", Review: "Reviewed"}}}
	check(t, &s, "pay", q, true)
	approval := Request{Action: "payReview", Name: "Approved", Target: s.Payroll[0].ID}
	check(t, &s, "staff", Request{Action: "leave", Name: "Unpaid", Start: "2026-12-16", End: "2026-12-17"}, true)
	check(t, &s, "owner", approval, false)
	check(t, &s, "hr", Request{Action: "Approved", Target: "staff", Start: "2026-12-16"}, true)
	check(t, &s, "owner", approval, false)
	q.PayRun.ID = approval.Target
	check(t, &s, "pay", q, true)
	if r := s.Payroll[0]; r.Base != 2800000 || r.Loss != 200000 || r.PaidDays != 2 {
		t.Fatal(r)
	}
	check(t, &s, "owner", approval, true)
	check(t, &s, "staff", Request{Action: "leave", Name: "Unpaid", Start: "2026-12-18", End: "2026-12-18"}, false)
	roll := Request{Action: "rollPayroll", Start: "2026-12", Plan: LeavePlan{Monthly: 30}}
	check(t, &s, "pay", roll, true)
	check(t, &s, "pay", roll, false)
	if r := s.Payroll[1]; r.Base != 3000000 || r.Month != "2027-01" || r.Status != "Draft" {
		t.Fatal(r)
	}
}
func TestTimedRulesAndRetry(t *testing.T) {
	s := fixture()
	s.Deals[0] = Deal{ID: "d", Owner: "owner", Value: 20000, Source: "Web", Stage: "Proposal", CloseDate: "2026-12-18", Client: "Studio"}
	check(t, &s, "owner", Request{Action: "rule", Rule: Rule{Trigger: "Close date reached", Action: "Update next action", Title: "Call {client}", Priority: "Normal", Stage: "Proposal", Minimum: 10000, Source: "web", Delay: 1}}, true)
	if !s.runScheduled(current) || len(s.Executions) != 1 || s.Deals[0].Next != "" {
		t.Fatal("delay")
	}
	s.Deals[0].Owner = "staff"
	if !s.runScheduled("2026-12-19T00:00:00Z") {
		t.Fatal("not scheduled")
	}
	if s.Executions[0].Status != "Unavailable" {
		t.Fatal(s.Executions)
	}
	s.Roles["Staff"] = []string{"Sales"}
	retry := Request{Action: "retryRule", Target: s.Executions[0].ID}
	check(t, &s, "staff", retry, false)
	check(t, &s, "owner", retry, true)
	check(t, &s, "owner", retry, false)
	if s.Deals[0].Next != "Call Studio" || s.runScheduled("2026-12-20T01:00:00Z") {
		t.Fatal("repeated execution")
	}
}
func TestFrozenArchiveBackup(t *testing.T) {
	dir := t.TempDir()
	a := open(filepath.Join(dir, "live.db"))
	defer a.db.Close()
	s := fixture()
	b := Bill{ID: "frozen", DealID: "d", Number: "LOCAL-001", Client: "Customer", Signer: "Test", Signed: time.Now().Format(time.RFC3339), Date: "2026-12-01", Qty: 1, Rate: 400, Total: 400}
	s.Bills = []Bill{b}
	tx, e := a.db.Begin()
	if e != nil {
		t.Fatal(e)
	}
	if e = storeArchive(tx, &s, b.ID); e != nil {
		t.Fatal(e)
	}
	if e = persist(tx, s); e != nil {
		t.Fatal(e)
	}
	for _, q := range []string{"DELETE FROM invoice_archive", "UPDATE invoice_archive SET digest='wrong'", "INSERT OR REPLACE INTO invoice_archive SELECT * FROM invoice_archive"} {
		if _, e = a.db.Exec(q); e == nil {
			t.Fatal(q)
		}
	}
	if e = a.backup(filepath.Join(dir, "backup.db")); e != nil {
		t.Fatal(e)
	}
	tx, e = a.db.Begin()
	if e != nil {
		t.Fatal(e)
	}
	defer tx.Rollback()
	b.Paid = 100
	raw, e := readArchive(tx, b, s.Archives[b.ID])
	if e != nil || !bytes.HasPrefix(raw, []byte("%PDF")) {
		t.Fatal(e)
	}
	b.Total++
	if _, e = readArchive(tx, b, s.Archives[b.ID]); e == nil {
		t.Fatal("accepted modified record")
	}
	s.Portals = map[string]string{"staff": "other"}
	w := httptest.NewRecorder()
	s.downloadArchive(w, tx, b.ID, "staff")
	if w.Code != 404 {
		t.Fatal("portal leak")
	}
}
