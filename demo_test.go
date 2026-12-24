package main

import (
	"fmt"
	"net/http"
	"os"
	"testing"
	"time"
)

// The demo is compiled only by go test. No shared credentials enter the ERP binary.
func TestDemoWorkspace(t *testing.T) {
	if os.Getenv("SATHONATE_PREVIEW") != "1" {
		t.Skip("interactive demo")
	}
	a := open(":memory:")
	defer a.db.Close()
	tx, e := a.db.Begin()
	if e != nil {
		t.Fatal(e)
	}
	s, e := load(tx)
	if e != nil {
		t.Fatal(e)
	}
	now := time.Now().In(time.FixedZone("IST", 19800))
	day := func(n int) string { return now.AddDate(0, 0, n).Format(time.DateOnly) }
	const owner = "owner@example.org"
	apply := func(who string, q Request) {
		if e := s.apply(q, who, now.Format(time.RFC3339)); e != nil {
			t.Fatal(q.Action, e)
		}
		s.Version++
	}
	apply(owner, Request{Action: "setup", Email: owner, Name: "Priya Mehta", Password: "Preview-Owner-71"})
	for _, u := range [][4]string{{"sales", "Arun Rao", "Sales", "Preview-Sales-72"}, {"staff", "Maya Shah", "Delivery", "Preview-Staff-73"}, {"finance", "Kabir Roy", "Finance", "Preview-Finance-74"}} {
		apply(owner, Request{Action: "enroll", Email: u[0] + "@example.org", Name: u[1], Role: u[2], Team: u[2], Password: u[3]})
	}
	for i, d := range [][3]string{{"Northwind Studio", "Booking platform", "Won"}, {"Cedar Works", "Design system", "Won"}, {"Atlas Foods", "Retail dashboard", "Proposal"}, {"Iris Labs", "Customer portal", "Qualified"}, {"Bluebird Press", "Editorial tools", "Negotiation"}, {"Maple Home", "Storefront", "Lead"}, {"Juniper Studio", "Mobile app", "Proposal"}} {
		who := owner
		if i == 6 {
			who = "sales@example.org"
		}
		apply(who, Request{Action: "deal", Deal: Deal{Client: d[0], Project: d[1], Stage: d[2], Contact: fmt.Sprintf("accounts%d@example.org", i), Value: int64(12500000 + i*2500000), Next: "Review scope and confirm timeline", Source: "Referral", CloseDate: day(i + 1)}})
	}
	id := s.Deals[0].ID
	apply(owner, Request{Action: "progress", Target: id, Name: "Development"})
	apply(owner, Request{Action: "work", Target: id, Item: Work{Title: "Review booking flow", Priority: "High", Kind: "Task", Due: day(3)}})
	apply(owner, Request{Action: "bill", Bill: Bill{DealID: id, Number: "DEMO-001", Date: day(0), Due: day(14), Description: "Booking platform · First milestone", Qty: 1, Rate: 7500000}})
	bill := s.Bills[0].ID
	apply(owner, Request{Action: "sign", Target: bill, Password: "Preview-Owner-71"})
	if e = storeArchive(tx, &s, bill); e != nil {
		t.Fatal(e)
	}
	apply(owner, Request{Action: "pay", Target: bill, Amount: 2500000})
	apply(owner, Request{Action: "portal", Target: id, Email: "client@example.org", Password: "Preview-Client-75"})
	apply("staff@example.org", Request{Action: "leave", Start: day(7), End: day(8)})
	if e = persist(tx, s); e != nil {
		t.Fatal(e)
	}
	fmt.Println("Demo ready at http://localhost:8790")
	t.Fatal(http.ListenAndServe("127.0.0.1:8790", routesAt(a, "localhost:8790")))
}
