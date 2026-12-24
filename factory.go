package main

import (
	"crypto/rand"
	"errors"
	"strings"
)

type Part struct {
	SKU, Lot string
	Qty      int64
}
type Recipe struct {
	ID, SKU, Description string
	Revision             int
	Parts                []Part
}
type Job struct {
	ID, RecipeID, SKU, Lot, Location, Due, Status, Planner, Operator, Inspector, Notes string
	Qty                                                                                int64
}
type Bid struct {
	ID, Order, Vendor, Notes string
	Cost, Days, Rating       int64
}
type Factory struct {
	Recipes []Recipe
	Jobs    []Job
	Bids    []Bid
}

func (s *State) onhand(sku, lot, loc string) int64 {
	var n int64
	for _, m := range s.Movements {
		if m.SKU == sku && m.Lot == lot {
			if m.To == loc {
				n += m.Quantity
			}
			if m.From == loc {
				n -= m.Quantity
			}
		}
	}
	return n
}
func (s *State) move(id, sku, lot, from, to, me, now string, n int64) {
	s.Movements = append(s.Movements, Movement{Reference: id, SKU: sku, Lot: lot, From: from, To: to, Employee: me, Date: istDay(now), Quantity: n})
}
func (s *State) factoryAction(q Request, me, now string) error {
	bad := errors.New("Check quantity, permissions and production status")
	if !has(s.Roles[s.Users[me].Role], "Stores") {
		return bad
	}
	switch q.Action {
	case "bid", "award":
		for i := range s.Orders {
			o := &s.Orders[i]
			if o.ID != q.Target || o.Status != "Requested" {
				continue
			}
			if q.Action == "bid" {
				b := q.Bid
				if strings.TrimSpace(b.Vendor) == "" || b.Cost <= 0 || b.Cost > 1e10 || b.Cost*o.Quantity > 1e12 || b.Days < 0 || b.Days > 3650 || b.Rating < 1 || b.Rating > 5 {
					return bad
				}
				b.ID = rand.Text()
				b.Order = o.ID
				s.Bids = append(s.Bids, b)
				return nil
			}
			if o.RequestedBy == me {
				return bad
			}
			for _, b := range s.Bids {
				if b.Order == o.ID && b.ID == q.Name {
					o.Vendor = b.Vendor
					o.UnitPrice = b.Cost
					o.Status = "Approved"
					o.ApprovedBy = me
					return nil
				}
			}
		}
	case "recipe":
		r := q.Recipe
		r.SKU = clean(r.SKU)
		r.ID = rand.Text()
		r.Revision = 1
		if r.SKU == "" || strings.TrimSpace(r.Description) == "" || len(r.Parts) < 1 || len(r.Parts) > 50 {
			return bad
		}
		for _, v := range s.Recipes {
			if v.SKU == r.SKU {
				r.Revision++
			}
		}
		seen := map[[2]string]bool{}
		for i := range r.Parts {
			p := &r.Parts[i]
			p.SKU = clean(p.SKU)
			p.Lot = clean(p.Lot)
			key := [2]string{p.SKU, p.Lot}
			if p.SKU == "" || p.SKU == r.SKU || p.Lot == "" || p.Qty <= 0 || p.Qty > 1e6 || seen[key] {
				return bad
			}
			seen[key] = true
		}
		s.Recipes = append(s.Recipes, r)
		return nil
	case "job":
		v := q.Job
		if !validDate(v.Due) || clean(v.Location) == "" || clean(v.Lot) == "" || v.Qty <= 0 || v.Qty > 1e6 {
			return bad
		}
		for _, r := range s.Recipes {
			if r.ID == q.Target {
				for _, j := range s.Jobs {
					if j.SKU == r.SKU && j.Lot == clean(v.Lot) {
						return errors.New("Output lot already planned")
					}
				}
				s.Jobs = append(s.Jobs, Job{ID: rand.Text(), SKU: r.SKU, Location: clean(v.Location), Lot: clean(v.Lot), RecipeID: r.ID, Qty: v.Qty, Due: v.Due, Status: "Planned", Planner: me})
				return nil
			}
		}
	case "produce", "quality":
		for i := range s.Jobs {
			j := &s.Jobs[i]
			if j.ID != q.Target {
				continue
			}
			if q.Action == "produce" {
				if j.Status == "Rework" {
					j.Operator = me
					j.Status = "Inspection"
					return nil
				}
				if j.Status != "Planned" {
					return bad
				}
				for _, r := range s.Recipes {
					if r.ID == j.RecipeID {
						for _, p := range r.Parts {
							if s.onhand(p.SKU, p.Lot, j.Location) < p.Qty*j.Qty {
								return errors.New("Insufficient component stock for " + p.SKU)
							}
						}
						for _, p := range r.Parts {
							s.move(rand.Text(), p.SKU, p.Lot, j.Location, "", me, now, p.Qty*j.Qty)
						}
						j.Status = "Inspection"
						j.Operator = me
						return nil
					}
				}
			} else {
				if j.Status != "Inspection" || j.Operator == me || strings.TrimSpace(q.End) == "" || !has([]string{"Passed", "Rework"}, q.Name) {
					return bad
				}
				j.Status = q.Name
				j.Notes = q.End
				j.Inspector = me
				if q.Name == "Passed" {
					s.move(j.ID, j.SKU, j.Lot, "", j.Location, me, now, j.Qty)
				}
				return nil
			}
		}
	}
	return bad
}
