package main

import "testing"

const current = "2026-12-18T09:00:00Z"

func fixture() State {
	return State{Users: map[string]Account{
		"owner": {User: User{Role: "Owner"}}, "hr": {User: User{Role: "HR"}}, "staff": {User: User{Role: "Staff"}}, "pay": {User: User{Role: "Pay"}}},
		Roles: map[string][]string{"Owner": rights, "HR": {"People"}, "Staff": {}, "Pay": {"Payroll"}},
		Deals: []Deal{{ID: "d", Stage: "Won", Client: "North", Project: "Site"}}}
}
func check(t *testing.T, s *State, who string, q Request, ok bool) {
	t.Helper()
	if e := s.apply(q, who, current); (e == nil) != ok {
		t.Fatalf("%s %s expected success=%v got %v", who, q.Action, ok, e)
	}
}
func TestDomesticGST(t *testing.T) {
	s := fixture()
	p := TaxProfile{"Test seller", "Bengaluru", "29ABCDE1234F1Z5", "29", "Regular"}
	for _, c := range "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ" {
		p.GSTIN = "29ABCDE1234F1Z" + string(c)
		if validGSTIN(p.GSTIN) {
			break
		}
	}
	if e := s.setTax(p); e != nil {
		t.Fatal(e)
	}
	if !validGSTIN("27AAPFU0939F1ZV") || validGSTIN("27AAPFU0939F1ZW") {
		t.Fatal("checksum")
	}
	b := Bill{DealID: "d", Number: "SAT-001", Date: "2026-12-18", Due: "2027-01-01", Description: "Engineering", Rate: 1000000, Qty: 2, Discount: 100000, Tax: 1800, GST: GST{POS: "29", HSN: "998314", BillingAddress: "South", IGST: 123}}
	check(t, &s, "owner", Request{Action: "bill", Bill: b}, true)
	a := s.Bills[0]
	if a.GST.CGST != 171000 || a.GST.SGST != 171000 || a.GST.IGST != 0 || a.Total != 2242000 {
		t.Fatal(a)
	}
	b.GST.POS = "27"
	if e := s.calculateGST(&b); e != nil || b.GST.IGST != 342000 || b.GST.SGST != 0 {
		t.Fatal(b, e)
	}
	s.postInvoice(b)
	if len(s.Journal) != 2 || s.Journal[1].Credit != "IGST payable" {
		t.Fatal("posting")
	}
	b.GST.HSN = ""
	if s.calculateGST(&b) == nil {
		t.Fatal("accepted missing HSN")
	}
	if fiscal("2027-03-31") != 2026 || fiscal("2027-04-01") != 2027 {
		t.Fatal("financial year")
	}
	v := VendorBill{Reference: "A", Vendor: "Services", Center: "HQ", Due: "2026-12-31", Account: "Purchases", Currency: "INR", GSTIN: p.GSTIN, Amount: 11800, SGST: 900, CGST: 900}
	check(t, &s, "owner", Request{Action: "vendor", Vendor: v}, true)
	if s.Journal[2].Amount != 10000 || len(s.Journal) != 5 {
		t.Fatal("input credit")
	}
	v.Reference = "B"
	v.IGST = 100
	check(t, &s, "owner", Request{Action: "vendor", Vendor: v}, false)
}
func TestTaxEstimator(t *testing.T) {
	for _, tc := range []struct{ gross, annual int64 }{{1275000, 0}, {1275010, 10}, {1300000, 26000}, {1675000, 124800}, {2475000, 312000}} {
		a, e := salaryEstimate(tc.gross*100, 0, "2026-04")
		if e != nil || a.Annual != tc.annual*100 || a.Monthly != a.Annual/12 && a.Monthly != (a.Annual+6)/12 {
			t.Fatal(tc, a, e)
		}
	}
	if _, e := salaryEstimate(507500001, 0, "2026-09"); e == nil {
		t.Fatal("surcharge")
	}
	if _, e := salaryEstimate(100000, 0, "2027-04"); e == nil {
		t.Fatal("year")
	}
}
func TestCloseAndAssets(t *testing.T) {
	s := fixture()
	entry := Request{Action: "journal", Posting: Posting{"2026-11-01", "Opening", "Cash", "Opening equity", 10000}}
	check(t, &s, "staff", entry, false)
	check(t, &s, "owner", entry, true)
	close := Request{Action: "close", Start: "2026-11", Name: "CLOSE"}
	check(t, &s, "owner", close, false)
	match := Request{Action: "match", Match: BankMatch{Index: 0, Reference: "A", Amount: -10000, Date: "2026-11-01"}}
	check(t, &s, "owner", match, false)
	match.Match.Amount = 10000
	check(t, &s, "owner", match, true)
	check(t, &s, "owner", match, false)
	check(t, &s, "owner", close, true)
	entry.Posting.Reference = "Late"
	check(t, &s, "owner", entry, false)
	check(t, &s, "owner", Request{Action: "asset", Asset: Asset{Name: "Monitor", Code: "MON", Center: "HQ", Cost: 10000, Months: 3}}, true)
	dep := Request{Action: "depreciate", Target: s.Assets[0].ID}
	check(t, &s, "owner", dep, true)
	check(t, &s, "owner", dep, false)
	for _, now := range []string{"2027-01-18T08:00:00Z", "2027-02-18T08:00:00Z"} {
		if e := s.apply(dep, "owner", now); e != nil {
			t.Fatal(e)
		}
	}
	if s.Assets[0].Accumulated != 10000 {
		t.Fatal("rounding")
	}
}
func TestPayrollAndPrivacy(t *testing.T) {
	s := fixture()
	s.Shifts = []Shift{{"staff", "2026-11-30T18:00:00Z", "2026-11-30T19:10:00Z"}}
	q := Request{Action: "payroll", PayRun: PayRun{Employee: "staff", Month: "2026-12", Base: 10000000, TDS: 10000, Rules: PayRules{Country: "IN", Region: "KA", Review: "sample", PFMode: "None", ESIMode: "None"}}}
	check(t, &s, "pay", q, true)
	if s.Payroll[0].Attendance != 40 {
		t.Fatal("shift boundary")
	}
	approve := Request{Action: "payReview", Name: "Approved", Target: s.Payroll[0].ID}
	check(t, &s, "pay", approve, false)
	check(t, &s, "owner", approve, true)
	q.PayRun.ID = s.Payroll[0].ID
	check(t, &s, "pay", q, false)
	approve.Name = "Settled"
	approve.End = "PAY1"
	check(t, &s, "pay", approve, true)
	check(t, &s, "pay", approve, false)
	if len(s.view("staff")["slips"].([]PayRun)) != 1 || len(s.view("hr")["slips"].([]PayRun)) != 0 {
		t.Fatal("slip access")
	}
	check(t, &s, "staff", Request{Action: "record", Record: Record{Kind: "Travel", Title: "Annual meeting", Body: "Pune"}}, true)
	check(t, &s, "hr", Request{Action: "respond", Target: s.Records[0].ID, Name: "Approved"}, true)
	if len(s.view("pay")["records"].([]Record)) != 0 {
		t.Fatal("request exposed")
	}
}
func TestPayrollReconciliation(t *testing.T) {
	s := fixture()
	s.Payroll = []PayRun{{ID: "1", Employee: "staff", Month: "2026-10", Base: 120050, TDS: 10000, Status: "Approved"}, {ID: "2", Employee: "hr", Month: "2026-10", Base: 80000, Status: "Approved"}}
	head := "Employee,Month,Net INR,Reference\nstaff,2026-10,1100.50,REF001\n"
	bad := head + "hr,2026-10,802,REF002"
	if s.importPayments(bad, "pay", current) == nil || len(s.Journal) > 0 || s.Payroll[0].Status != "Approved" {
		t.Fatal("partial import")
	}
	valid := head + "hr,2026-10,800,REF002"
	if e := s.importPayments(valid, "pay", current); e != nil {
		t.Fatal(e)
	}
	if s.importPayments(valid, "pay", current) == nil || len(s.Journal) != 2 {
		t.Fatal("payment replay")
	}
}
