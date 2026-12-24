package main

import (
	"crypto/rand"
	"errors"
	"golang.org/x/crypto/bcrypt"
	"strings"
	"time"
)

func (s *State) apply(q Request, me, now string) error {
	if s.Portals[me] != "" && !has([]string{"sale", "customerReview", "requestSupport", "password", "enableMFA", "disableMFA", "revoke"}, q.Action) {
		return bad
	}
	if e := s.change(q, me, now); e != nil {
		return e
	}
	s.History = append(s.History, Event{now, me, q.Action, q.Target})
	return nil
}
func (s *State) change(q Request, me, now string) error {
	u := s.Users[me]
	can := func(k string) bool { return has(s.Roles[u.Role], k) }
	day := istDay(now)
	switch q.Action {
	case "enableMFA", "disableMFA", "revoke":
		t, _ := time.Parse(time.RFC3339, now)
		return s.security(q, me, t)
	case "password":
		if len(q.NewPassword) < 12 || bcrypt.CompareHashAndPassword([]byte(u.Hash), []byte(q.Password)) != nil {
			return bad
		}
		h, e := bcrypt.GenerateFromPassword([]byte(q.NewPassword), 12)
		if e != nil {
			return bad
		}
		u.Hash = string(h)
		s.Users[me] = u
	case "setup", "enroll":
		if q.Action == "setup" {
			if len(s.Users) != 0 {
				return bad
			}
			q.Role = "Owner"
			q.Team = "Management"
		} else if !can("Admin") || q.Role == "Owner" {
			return bad
		}
		_, exists := s.Users[q.Email]
		_, ok := s.Roles[q.Role]
		if exists || !ok || !strings.Contains(q.Email, "@") || strings.TrimSpace(q.Name) == "" || len(q.Password) < 12 {
			return bad
		}
		h, e := bcrypt.GenerateFromPassword([]byte(q.Password), 12)
		if e != nil {
			return bad
		}
		s.Users[q.Email] = Account{User{q.Name, q.Team, q.Role, false}, string(h)}
		s.Events = append(s.Events, WorkforceEvent{q.Email, day, true})
	case "role":
		if !can("Admin") || strings.TrimSpace(q.Role) == "" || has([]string{"Owner", "Client"}, q.Role) {
			return bad
		}
		for _, k := range q.Permissions {
			if !has(rights, k) || k == "Admin" {
				return bad
			}
		}
		s.Roles[q.Role] = q.Permissions
	case "assign", "toggle":
		a, ok := s.Users[q.Target]
		if !ok || !can("Admin") || a.Role == "Owner" {
			return bad
		}
		if q.Action == "toggle" {
			a.Disabled = !a.Disabled
			if s.Portals[q.Target] == "" {
				s.Events = append(s.Events, WorkforceEvent{q.Target, day, !a.Disabled})
			}
		} else {
			if _, ok := s.Roles[q.Role]; !ok || q.Role == "Owner" || s.Portals[q.Target] != "" {
				return bad
			}
			a.Role = q.Role
			a.Team = q.Team
		}
		s.Users[q.Target] = a
	case "in", "out", "pause", "resume":
		return s.pause(me, q.Action, now)
	case "missingShift", "reviewShift", "reassign", "renewal":
		return s.reviewAction(q, me, now)
	case "seal":
		return s.seal(q, me)
	case "leadImport":
		list, err := s.leads(q.Name, me)
		if err != nil {
			return err
		}
		for _, d := range list {
			if err := s.change(Request{Action: "deal", Deal: d}, me, now); err != nil {
				return err
			}
		}
	case "processScheduled", "retryRule", "cancelRule", "readNotice":
		return s.manageExecution(q, me, now)
	case "planLeave":
		return s.planLeave(q, me, now)
	case "rollPayroll":
		return s.rollPayroll(q, me, now)
	case "roster", "offerDuty", "acceptDuty", "reviewDuty", "declineDuty", "cancelDuty":
		return s.dutyAction(q, me, now)
	case "calendar", "goal", "checkItem", "checkDone", "checkReview", "addContact", "suppressContact", "dependency":
		return s.planningAction(q, me, now)
	case "leave":
		if !validDate(q.Start) || !validDate(q.End) || q.End < q.Start {
			return bad
		}
		for _, x := range s.Leaves {
			if x.Employee == me && x.Status != "Rejected" && x.Start <= q.End && x.End >= q.Start {
				return bad
			}
		}
		return s.requestLeave(q, me, now)
	case "Approved", "Rejected":
		if !can("People") || me == q.Target {
			return bad
		}
		for i, x := range s.Leaves {
			if x.Employee == q.Target && x.Start == q.Start && x.Status == "Pending" {
				if x.Kind != "" && s.lockedPay(q.Target, x.Start[:7]) {
					return bad
				}
				if q.Action == "Approved" {
					for _, d := range s.Duties {
						if d.Employee != x.Employee || d.Status == "Cancelled" {
							continue
						}
						_, end := interval(d)
						if istDay(d.Start) <= x.End && istDay(end.Add(-time.Second).Format(time.RFC3339)) >= x.Start {
							return errors.New("Reassign or cancel overlapping shifts first")
						}
					}
				}
				s.Leaves[i].Status = q.Action
				return nil
			}
		}
		return bad
	case "deal":
		d := q.Deal
		if !can("Sales") || strings.TrimSpace(d.Client) == "" || strings.TrimSpace(d.Project) == "" || d.Value < 0 || !has([]string{"Lead", "Qualified", "Proposal", "Negotiation", "Won", "Lost"}, d.Stage) || d.Stage == "Won" && strings.TrimSpace(d.Contact) == "" || d.CloseDate != "" && !validDate(d.CloseDate) {
			return bad
		}
		if d.Stage == "Lost" && strings.TrimSpace(d.LossReason) == "" {
			return errors.New("Record the reason for losing the deal")
		}
		if d.ID == "" {
			if d.AccountID != "" {
				found := false
				for _, x := range s.Deals {
					if x.ID == d.AccountID && x.Stage == "Won" && s.owned(x, me) && clean(x.Client) == clean(d.Client) {
						d.AccountID = x.AccountID
						if d.AccountID == "" {
							d.AccountID = x.ID
						}
						d.Client = x.Client
						found = true
						break
					}
				}
				if !found {
					return errors.New("Choose a won project for the same customer")
				}
			}
			d.ID = rand.Text()
			d.Owner = me
			d.Progress = "Planned"
			s.Deals = append(s.Deals, d)
			s.trigger(d, "New deal", now)
			if d.Stage == "Won" {
				s.handoff(d, now)
			}
			return nil
		}
		for i, x := range s.Deals {
			if x.ID == d.ID && owned(x, me) {
				if x.Stage == "Won" && d.Stage != "Won" {
					return bad
				}
				d.AccountID = x.AccountID
				if (x.AccountID != "" || x.Stage == "Won") && d.Client != x.Client {
					return bad
				}
				d.Owner = x.Owner
				d.Progress = x.Progress
				s.Deals[i] = d
				if d.Stage != x.Stage {
					s.trigger(d, "Stage changed", now)
				}
				if d.Stage == "Won" && x.Stage != "Won" {
					s.handoff(d, now)
				}
				return nil
			}
		}
		return bad
	case "progress":
		if !can("Delivery") || !has([]string{"Planned", "Started", "Development", "QA", "Completed", "Delivered", "Maintenance", "Closed", "On hold"}, q.Name) {
			return bad
		}
		for i, d := range s.Deals {
			if d.ID == q.Target && d.Stage == "Won" {
				if d.Progress != q.Name {
					s.Changes = append(s.Changes, Change{d.ID, now, q.Name})
				}
				s.Deals[i].Progress = q.Name
				if q.Name == "Delivered" && d.Progress != q.Name {
					s.trigger(d, "Delivered", now)
				}
				return nil
			}
		}
		return bad
	case "archiveLegacy":
		if !can("Finance") || s.Archives[q.Target] != "" {
			return bad
		}
		_, e := s.invoiceFor(q.Target)
		return e
	case "approveInvoice":
		if !can("Finance") {
			return bad
		}
		for i := range s.Bills {
			b := &s.Bills[i]
			if b.ID == q.Target && b.Signer == "" && b.ApprovedAt == "" && b.GST.Seller == s.TaxProfile {
				b.ApprovedBy = me
				b.ApprovedAt = now
				return nil
			}
		}
		return bad
	case "bill":
		if !can("Finance") {
			return bad
		}
		return s.saveBill(q.Bill)
	case "sign", "pay":
		for i := range s.Bills {
			b := &s.Bills[i]
			if b.ID != q.Target {
				continue
			}
			if q.Action == "sign" {
				if !can("Sign") || b.Signer != "" || b.GST.Seller != s.TaxProfile || !validDate(b.Date) || b.Date[:7] <= s.Closed || bcrypt.CompareHashAndPassword([]byte(u.Hash), []byte(q.Password)) != nil {
					return bad
				}
				if s.Stamp != "" && b.ApprovedAt == "" {
					return errors.New("Finance must approve this invoice revision before signing")
				}
				b.Signer = u.Name
				if s.Stamp != "" && s.Signatures[me] == "" {
					return errors.New("Add your signature in Security before signing")
				}
				if s.Stamp != "" {
					b.Seal = s.Stamp
					b.Autograph = s.Signatures[me]
				}
				b.Signed = now
				s.postInvoice(*b)
			} else {
				if !can("Finance") || b.Signer == "" || q.Amount <= 0 || q.Amount > b.Total-b.Paid {
					return bad
				}
				s.Receipts = append(s.Receipts, Receipt{b.ID, now, me, q.Amount})
				b.Paid += q.Amount
				s.post(now, b.Number, "Cash", "Receivables", q.Amount)
			}
			return nil
		}
		return bad
	case "profile":
		if !can("Finance") || !can("Admin") {
			return bad
		}
		return s.setTax(q.Profile)
	case "attest", "trustCertificate":
		return s.attest(q, me, now)
	case "settlements":
		return s.importPayments(q.Name, me, now)
	case "filing", "registerIRN":
		return s.complianceAction(q, me, now)
	case "quote", "accept", "decline", "work", "hours", "status":
		return s.operation(q, me, now)
	case "dashboard", "portal", "requestSupport", "rule", "removeRule", "reviewTime":
		return s.workflowAction(q, me, now)
	case "expense", "reviewExpense", "candidate", "payroll":
		return s.businessAction(q, me, now)
	case "payReview", "vacancy", "score", "offer", "hire", "record", "respond":
		return s.peopleAction(q, me, now)
	case "account", "journal", "reverse", "budget", "vendor", "vendorPay", "asset", "assignAsset", "depreciate", "match", "close":
		return s.financeAction(q, me, now)
	case "purchase", "purchaseDecision", "receive", "linkBill", "transfer":
		return s.stockAction(q, me, now)
	case "bid", "award", "recipe", "job", "produce", "quality":
		return s.factoryAction(q, me, now)
	case "vehicle", "visit", "worksheet", "customerReview":
		return s.fieldAction(q, me, now)
	case "contactLog", "pageDraft", "pageStatus":
		return s.intelligenceAction(q, me)
	case "listing", "publish", "sale", "saleStatus":
		return s.commerceAction(q, me, now)
	default:
		return bad
	}
	return nil
}
func (s *State) saveBill(b Bill) error {
	if !validDate(b.Date) || b.Date[:7] <= s.Closed || !validDate(b.Due) || b.Due < b.Date || strings.TrimSpace(b.Number) == "" || strings.TrimSpace(b.Description) == "" || b.Tax < 0 || b.Tax > 10000 {
		return bad
	}
	b.Lines = nil
	b.Paid = 0
	b.Signer = ""
	b.ApprovedBy = ""
	b.ApprovedAt = ""
	b.Revision = 1
	b.Seal = ""
	b.Autograph = ""
	b.Signed = ""
	b.Number = strings.TrimSpace(b.Number)
	found := false
	for _, d := range s.Deals {
		if d.ID == b.DealID && d.Stage == "Won" {
			found = true
			b.Client = d.Client
			b.Contact = d.Contact
		}
	}
	if !found {
		return bad
	}
	idx := -1
	for i, x := range s.Bills {
		if x.ID == b.ID {
			if x.Signer != "" || x.QuoteID != b.QuoteID || x.DealID != b.DealID || !validDate(x.Date) || x.Date[:7] <= s.Closed {
				return bad
			}
			idx = i
		} else if strings.EqualFold(x.Number, b.Number) && fiscal(x.Date) == fiscal(b.Date) || b.QuoteID != "" && x.QuoteID == b.QuoteID {
			return bad
		}
	}
	if b.QuoteID != "" {
		for _, x := range s.Quotes {
			if x.ID == b.QuoteID && x.DealID == b.DealID && x.Status == "Accepted" {
				b.Lines = x.Lines
				b.Qty = 1
				b.Rate = x.Total
				b.Discount = 0
			}
		}
		if len(b.Lines) == 0 {
			return bad
		}
	}
	if b.Qty < 1 || b.Rate < 1 || b.Qty > 100000000000000/b.Rate || b.Discount < 0 || b.Discount >= b.Qty*b.Rate {
		return bad
	}
	if e := s.calculateGST(&b); e != nil {
		return e
	}
	if idx >= 0 {
		b.Revision = s.Bills[idx].Revision + 1
		s.Bills[idx] = b
	} else if b.ID == "" {
		b.ID = rand.Text()
		s.Bills = append(s.Bills, b)
	} else {
		return bad
	}
	return nil
}
