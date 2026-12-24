package main

import (
	"golang.org/x/crypto/bcrypt"
	"testing"
)

func TestReviewAndPauseBoundaries(t *testing.T) {
	s := fixture()
	for _, a := range []struct{ k, at string }{{"in", "09:00"}, {"pause", "10:00"}, {"resume", "10:30"}, {"out", "11:00"}} {
		if e := s.apply(Request{Action: a.k}, "staff", "2026-12-15T"+a.at+":00Z"); e != nil {
			t.Fatal(e)
		}
	}
	if attendance(s.Shifts, "staff", "2026-12") != 90 {
		t.Fatal("break counted")
	}
	check(t, &s, "staff", Request{Action: "missingShift", Start: "2026-12-15T15:35", End: "2026-12-15T15:40", Name: "overlap break"}, false)
	check(t, &s, "staff", Request{Action: "missingShift", Start: "2026-12-14T21:00", End: "2026-12-15T05:00", Name: "overnight"}, true)
	decision := Request{Action: "reviewShift", Target: s.Corrections[0].ID, Name: "Approved"}
	s.Roles["Staff"] = []string{"People"}
	check(t, &s, "staff", decision, false)
	check(t, &s, "hr", decision, true)
	check(t, &s, "hr", decision, false)
	if attendance(s.Shifts, "staff", "2026-12") != 570 {
		t.Fatal("shift correction lost")
	}
}
func TestRevisionAndSignerBoundaries(t *testing.T) {
	s := fixture()
	u := s.Users["owner"]
	h, _ := bcrypt.GenerateFromPassword([]byte("test-only-password"), bcrypt.MinCost)
	u.Hash = string(h)
	u.Name = "Test"
	s.Users["owner"] = u
	s.Stamp = "synthetic"
	s.Signatures = map[string]string{"owner": "mark"}
	b := Bill{Number: "X", Date: "2026-12-01", Due: "2026-12-31", DealID: "d", Description: "Example", Qty: 1, Rate: 12000, Seal: "forged", ApprovedBy: "other", ApprovedAt: current}
	check(t, &s, "owner", Request{Action: "bill", Bill: b}, true)
	b = s.Bills[0]
	if b.Seal != "" || b.ApprovedBy != "" {
		t.Fatal("client controlled approval")
	}
	approve := Request{Action: "approveInvoice", Target: b.ID}
	sign := Request{Action: "sign", Target: b.ID, Password: "test-only-password"}
	check(t, &s, "owner", sign, false)
	check(t, &s, "owner", approve, true)
	b.Rate = 15000
	check(t, &s, "owner", Request{Action: "bill", Bill: b}, true)
	if s.Bills[0].Revision != 2 || s.Bills[0].ApprovedAt != "" {
		t.Fatal("stale approval")
	}
	check(t, &s, "owner", sign, false)
	check(t, &s, "owner", approve, true)
	check(t, &s, "owner", sign, true)
	s.Stamp = "different"
	if s.Bills[0].Seal != "synthetic" || s.Bills[0].Autograph != "mark" {
		t.Fatal("signed artwork changed")
	}
}
func TestAccountIsolationAndDuplicateImport(t *testing.T) {
	s := fixture()
	s.Deals[0].Owner = "owner"
	d := Deal{Client: "North", Project: "New project", Contact: "Test", Stage: "Won", AccountID: "d"}
	s.Roles["Staff"] = []string{"Sales"}
	check(t, &s, "staff", Request{Action: "deal", Deal: d}, false)
	check(t, &s, "owner", Request{Action: "deal", Deal: d}, true)
	d.AccountID = ""
	check(t, &s, "staff", Request{Action: "deal", Deal: d}, true)
	if s.Deals[1].AccountID != "d" || s.Deals[2].AccountID != "" {
		t.Fatal("account match")
	}
	check(t, &s, "staff", Request{Action: "leadImport", Name: "Client,Project,Contact,Source,Value INR\nOne,A,Joe,Web,12\nONE,a,Jane,Web,50"}, false)
	if len(s.Deals) != 3 {
		t.Fatal("partial import")
	}
}
