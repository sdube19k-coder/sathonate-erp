package main

import "testing"

func TestRosterAtomicity(t *testing.T) {
	s := fixture()
	d := Duty{Employee: "staff", Start: "2027-03-13T02:30", End: "2027-03-13T09:30", Zone: "America/New_York", Repeat: "Daily", Count: 2, Location: "Remote"}
	check(t, &s, "owner", Request{Action: "roster", Duty: d}, false)
	if len(s.Duties) != 0 {
		t.Fatal("partial series")
	}
	d.Start = "2027-03-13T01:30"
	q := Request{Action: "roster", Duty: d}
	check(t, &s, "staff", q, false)
	check(t, &s, "hr", q, true)
	check(t, &s, "hr", q, false)
	a, b := interval(s.Duties[1])
	if b.Sub(a).Hours() != 7 {
		t.Fatal("DST")
	}
	check(t, &s, "staff", Request{Action: "offerDuty", Target: s.Duties[0].ID, Email: "pay"}, true)
	check(t, &s, "owner", Request{Action: "reviewDuty", Target: s.Duties[0].ID}, false)
}
func TestForeignLedger(t *testing.T) {
	s := fixture()
	f := ForeignPay{Currency: "EUR", FX: 90000000, RateDate: "2026-12-10", Reference: "sample", Salary: 200000, Employee: 1000, Employer: 2000, Bands: []Band{{100000, 1000}, {0, 2000}}}
	r := PayRun{Employee: "staff", Month: "2026-12", Rules: PayRules{Country: "DE", Region: "Test", Review: "example"}, Foreign: &f}
	check(t, &s, "pay", Request{Action: "payroll", PayRun: r}, true)
	if f.Net != 169000 || f.Tax != 30000 || s.Payroll[0].Deductions != 2790000 {
		t.Fatal(f)
	}
	check(t, &s, "owner", Request{Action: "payReview", Name: "Approved", Target: s.Payroll[0].ID}, true)
	var total int64
	for _, j := range s.Journal {
		total += j.Amount
	}
	if total != 18180000 {
		t.Fatal(total)
	}
}
