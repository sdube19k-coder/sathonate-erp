package main

import "testing"

func TestBusinessControls(t *testing.T) {
	const now = "2026-12-18T07:00:00Z"
	s := State{Users: map[string]Account{}, Roles: map[string][]string{"Owner": rights, "HR": {"People"}, "Employee": {}}, Deals: []Deal{{ID: "d", Client: "Client", Contact: "Buyer", Stage: "Won", Project: "Site", Owner: "a"}}}
	for email, role := range map[string]string{"a": "Owner", "hr": "HR", "staff": "Employee"} {
		s.Users[email] = Account{User: User{Name: email, Role: role}}
	}
	run := func(me string, q Request, ok bool) {
		t.Helper()
		if e := s.apply(q, me, now); (e == nil) != ok {
			t.Fatalf("%s %s %v", me, q.Action, e)
		}
	}
	run("a", Request{Action: "rule", Rule: Rule{Trigger: "Delivered", Title: "Follow up", Days: 2, Priority: "High"}}, true)
	progress := Request{Action: "progress", Target: "d", Name: "Delivered"}
	run("a", progress, true)
	run("a", progress, true)
	if len(s.Work) != 1 || s.Work[0].Due != "2026-12-20" {
		t.Fatal("rule failed")
	}
	run("a", Request{Action: "hours", Target: s.Work[0].ID, Entry: TimeEntry{Date: "2026-12-18", Minutes: 45, Notes: "Design"}}, true)
	review := Request{Action: "reviewTime", Target: s.Hours[0].ID, Name: "Approved"}
	run("a", review, false)
	run("hr", review, true)
	run("hr", review, false)
	pay := Request{Action: "payroll", PayRun: PayRun{Employee: "a", Base: 500000, Month: "2026-12"}}
	run("hr", pay, false)
	run("a", pay, true)
	run("a", pay, false)
	if s.Payroll[0].Minutes != 45 || s.view("hr")["payroll"] != nil {
		t.Fatal("payroll access")
	}
	claim := Request{Action: "expense", Expense: Expense{Date: "2026-12-17", Category: "Travel", Description: "Train", Reference: "R1", Amount: 1500}}
	run("staff", claim, true)
	run("staff", claim, false)
	expense := Request{Action: "reviewExpense", Target: s.Expenses[0].ID, Name: "Approved"}
	run("staff", expense, false)
	run("a", expense, true)
	run("a", expense, false)
	expense.Name = "Reimbursed"
	run("a", expense, true)
	run("a", expense, false)
	if len(s.Journal) != 2 || s.Journal[0].Credit != s.Journal[1].Debit || s.view("staff")["journal"] != nil {
		t.Fatal("journal")
	}
	s.Quotes = []Quote{{ID: "q", DealID: "d", Status: "Accepted", Total: 30000, Lines: []Line{{"One", 2, 10000}, {"Two", 1, 10000}}}}
	bill := Request{Action: "bill", Bill: Bill{QuoteID: "q", DealID: "d", Date: "2026-12-18", Due: "2027-01-01", Number: "I1", Description: "Work", Tax: 1000, Rate: 1}}
	run("a", bill, true)
	bill.Bill.Number = "I2"
	run("a", bill, false)
	if s.Bills[0].Total != 33000 || len(s.Bills[0].Lines) != 2 {
		t.Fatal("quote amount")
	}
	run("a", Request{Action: "portal", Target: "d", Email: "client@example.org", Password: "test-login-only"}, true)
	const client = "client@example.org"
	run(client, Request{Action: "requestSupport", Name: "Help"}, true)
	run(client, claim, false)
	run(client, Request{Action: "in"}, false)
	v := s.view(client)
	if v["ops"] != nil || v["users"] != nil || v["journal"] != nil || len(v["bills"].([]map[string]any)) != 0 {
		t.Fatal("portal leaked data")
	}
	s.Bills[0].Signer = "Owner"
	s.Bills = append(s.Bills, Bill{Signer: "Owner", DealID: "elsewhere"})
	if len(s.view(client)["bills"].([]map[string]any)) != 1 {
		t.Fatal("project scope")
	}
}
