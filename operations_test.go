package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"testing"
)

func TestOperations(t *testing.T) {
	const now = "2026-12-18T12:00:00Z"
	s := State{Roles: map[string][]string{"Sales": {"Sales"}, "Delivery": {"Delivery"}}, Users: map[string]Account{"rep": {User: User{Role: "Sales"}}, "other": {User: User{Role: "Sales"}}, "dev": {User: User{Role: "Delivery"}}}, Deals: []Deal{{ID: "a", Owner: "rep", Stage: "Lead", Client: "Example", Contact: "Billing", Project: "Project"}}}
	run := func(user string, q Request, ok bool) {
		t.Helper()
		if err := s.apply(q, user, now); (err == nil) != ok {
			t.Fatalf("%s %s: %v", user, q.Action, err)
		}
	}
	run("rep", Request{Action: "work", Target: "a", Item: Work{Title: "Call", Kind: "Follow-up", Priority: "High", Due: "2026-12-19"}}, true)
	q := Request{Action: "quote", Target: "a", Quote: Quote{Expires: "2026-12-20", Lines: []Line{{"A", 2, 500}, {"B", 1, 900}}}}
	run("other", q, false)
	run("rep", q, true)
	run("rep", q, true)
	if s.Quotes[0].Status != "Superseded" || s.Deals[0].Value != 1900 || s.Quotes[1].Revision != 2 {
		t.Fatal("revision")
	}
	accept := Request{Action: "accept", Target: "a", Quote: Quote{ID: s.Quotes[0].ID, Evidence: "approved"}}
	run("rep", accept, false)
	accept.Quote.ID = s.Quotes[1].ID
	run("other", accept, false)
	run("rep", accept, true)
	run("rep", accept, false)
	if len(s.Work) != 2 || s.Work[0].Status != "Done" || s.Deals[0].Stage != "Won" {
		t.Fatal("handoff")
	}
	if len(s.operationsView("other").Quotes) != 0 || len(s.operationsView("dev").Quotes) != 0 || len(s.operationsView("dev").Work) != 1 {
		t.Fatal("visibility")
	}
	run("dev", Request{Action: "work", Target: "a", Item: Work{Title: "Fix", Kind: "Ticket", Priority: "Urgent", Due: "2026-12-19"}}, true)
	closeTicket := Request{Action: "status", Target: s.Work[2].ID, Name: "Done"}
	run("dev", closeTicket, false)
	closeTicket.Item.Resolution = "Fixed"
	run("rep", closeTicket, false)
	run("dev", closeTicket, true)
	log := Request{Action: "hours", Target: s.Work[2].ID, Entry: TimeEntry{Minutes: 800, Date: "2026-12-18", Notes: "Support"}}
	run("rep", log, false)
	run("dev", log, true)
	run("dev", log, false)
}
func TestUI(t *testing.T) {
	if os.Getenv("ERP_UI_TEST") != "1" {
		t.Skip("set ERP_UI_TEST=1 after building UI")
	}
	a := open(":memory:")
	defer a.db.Close()
	srv := httptest.NewServer(a)
	defer srv.Close()
	cmd := exec.Command("node", "smoke.cjs", srv.URL)
	if out, e := cmd.CombinedOutput(); e != nil {
		t.Fatalf("%v %s", e, out)
	}
}
func TestLayouts(t *testing.T) {
	if os.Getenv("ERP_LAYOUT_TEST") != "1" {
		t.Skip("requires built dist and local Edge")
	}
	a := open(":memory:")
	defer a.db.Close()
	mux := http.NewServeMux()
	mux.Handle("/api", a)
	mux.Handle("/", http.FileServer(http.Dir("dist")))
	srv := httptest.NewServer(mux)
	defer srv.Close()
	cmd := exec.Command("node", "layout.cjs", srv.URL)
	if out, e := cmd.CombinedOutput(); e != nil {
		t.Fatalf("%v %s", e, out)
	}
}
