package main

import (
	"crypto/rand"
	"errors"
	"strings"
)

type Purchase struct {
	Received                                                                                         int64
	ID, SKU, Description, Vendor, Location, Status, RequestedBy, ApprovedBy, Reference, VendorBillID string
	Quantity, UnitPrice, Reorder                                                                     int64
}
type Movement struct {
	SKU, From, To, Reference, Date, Employee, Lot string
	Quantity                                      int64
}
type Stock struct {
	Orders    []Purchase
	Movements []Movement
}

func clean(s string) string { return strings.ToUpper(strings.TrimSpace(s)) }
func (s *State) stockAction(q Request, me, now string) error {
	p := s.Roles[s.Users[me].Role]
	bad := errors.New("Check purchase status, permissions and reference")
	if !has(p, "Stores") && !(q.Action == "linkBill" && has(p, "Finance")) {
		return bad
	}
	m := q.Movement
	m.From = clean(m.From)
	m.To = clean(m.To)
	m.SKU = clean(m.SKU)
	m.Lot = clean(m.Lot)
	m.Reference = clean(m.Reference)
	m.Date = istDay(now)
	m.Employee = me
	if q.Action == "transfer" || q.Action == "receive" {
		if m.Reference == "" || m.Lot == "" {
			return bad
		}
		for _, x := range s.Movements {
			if x.Reference == m.Reference {
				return errors.New("Movement reference already used")
			}
		}
	}
	switch q.Action {
	case "purchase":
		a := q.Purchase
		a.SKU = clean(a.SKU)
		a.Location = clean(a.Location)
		a.Vendor = strings.TrimSpace(a.Vendor)
		if a.SKU == "" || a.Location == "" || a.Vendor == "" || strings.TrimSpace(a.Description) == "" || a.Quantity < 1 || a.Quantity > 1000000 || a.UnitPrice < 1 || a.UnitPrice > 1e10 || a.Quantity*a.UnitPrice > 1e12 || a.Reorder < 0 || a.Reorder > 1000000 {
			return bad
		}
		a.Received = 0
		a.ID = rand.Text()
		a.Status = "Requested"
		a.RequestedBy = me
		a.ApprovedBy = ""
		a.Reference = ""
		a.VendorBillID = ""
		s.Orders = append(s.Orders, a)
		return nil
	case "purchaseDecision", "receive", "linkBill":
		for i := range s.Orders {
			a := &s.Orders[i]
			if a.ID != q.Target {
				continue
			}
			switch q.Action {
			case "purchaseDecision":
				if a.RequestedBy == me || a.Status != "Requested" || !has([]string{"Approved", "Rejected"}, q.Name) {
					return bad
				}
				a.Status = q.Name
				a.ApprovedBy = me
			case "receive":
				if a.Status != "Approved" && a.Status != "Partial" {
					return bad
				}
				if q.Amount == 0 {
					q.Amount = a.Quantity - a.Received
				}
				if q.Amount < 1 || q.Amount > a.Quantity-a.Received {
					return bad
				}
				m.Quantity = q.Amount
				a.Received += m.Quantity
				m.SKU = a.SKU
				m.From = ""
				m.To = a.Location
				s.Movements = append(s.Movements, m)
				a.Reference = m.Reference
				a.Status = "Partial"
				if a.Received == a.Quantity {
					a.Status = "Received"
				}
			case "linkBill":
				if !has(p, "Finance") || a.Status != "Received" {
					return bad
				}
				for _, other := range s.Orders {
					if other.VendorBillID == q.Name {
						return bad
					}
				}
				for _, v := range s.Vendors {
					if v.ID == q.Name && v.Amount == a.Quantity*a.UnitPrice && strings.EqualFold(a.Vendor, v.Vendor) {
						a.VendorBillID = v.ID
						a.Status = "Matched"
						return nil
					}
				}
				return errors.New("Vendor and gross amount must match")
			}
			return nil
		}
	case "transfer":
		if m.From == m.To || m.From == "" || m.To == "" || m.Quantity < 1 {
			return bad
		}
		var available int64
		for _, x := range s.Movements {
			if x.SKU == m.SKU && x.Lot == m.Lot {
				if x.To == m.From {
					available += x.Quantity
				}
				if x.From == m.From {
					available -= x.Quantity
				}
			}
		}
		if available < m.Quantity {
			return errors.New("Insufficient stock for this lot at the selected warehouse")
		}
		s.Movements = append(s.Movements, m)
		return nil
	}
	return bad
}
