package main

import "testing"

func TestPlanningRights(t *testing.T) {
	s := fixture()
	s.Roles["Staff"] = []string{"Delivery"}
	s.Work = []Work{{ID: "a", DealID: "d", Kind: "Task", Status: "Open"}, {ID: "b", DealID: "d", Kind: "Task", Status: "Open"}}
	check(t, &s, "staff", Request{Action: "dependency", Target: "b", Name: "a"}, true)
	check(t, &s, "staff", Request{Action: "dependency", Target: "a", Name: "b"}, false)
	check(t, &s, "staff", Request{Action: "status", Target: "b", Name: "Done"}, false)
	check(t, &s, "staff", Request{Action: "status", Target: "a", Name: "Done"}, true)
	check(t, &s, "staff", Request{Action: "status", Target: "b", Name: "Done"}, true)
	check(t, &s, "staff", Request{Action: "status", Target: "a", Name: "Open"}, false)
	check(t, &s, "staff", Request{Action: "goal", Email: "owner", Start: "2026-12", Amount: 1}, false)
	check(t, &s, "staff", Request{Action: "addContact", Target: "d", Email: "x@example.org", Name: "x"}, false)
}
