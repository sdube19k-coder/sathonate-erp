package main

import (
	"crypto/rand"
	"strings"
	"time"
)

type Listing struct {
	ID, Kind, Title, SKU, Location, Lot, Date, Description string
	Price, Capacity                                        int64
	Active                                                 bool
}
type Sale struct {
	ID, Item, Customer, Title, Kind, Date, Due, Status, Operator, Tracking, Payment, Refund string
	Qty, Total, Points                                                                      int64
}
type Commerce struct {
	Catalog []Listing
	Sales   []Sale
}

func (s *State) commerceView(me string) Commerce {
	var c Commerce
	for _, x := range s.Catalog {
		if x.Active {
			x.Location = ""
			x.Lot = ""
			c.Catalog = append(c.Catalog, x)
		}
	}
	for _, x := range s.Sales {
		if x.Customer == me {
			x.Payment = ""
			x.Refund = ""
			x.Operator = ""
			c.Sales = append(c.Sales, x)
		}
	}
	return c
}
func (s *State) commerceAction(q Request, me, now string) error {
	portal := s.Portals[me] != ""
	if !(portal && q.Action == "sale") && !has(s.Roles[s.Users[me].Role], "Commerce") {
		return bad
	}
	day := istDay(now)
	if q.Action == "listing" {
		x := q.Listing
		if strings.TrimSpace(x.Title) == "" || x.Price <= 0 || x.Price > 100000000000000 {
			return bad
		}
		x.ID = rand.Text()
		x.Active = true
		switch x.Kind {
		case "Product", "Rental":
			x.SKU = clean(x.SKU)
			if s.onhand(x.SKU, x.Lot, x.Location) < 1 {
				return bad
			}
		case "Appointment", "Event":
			if _, e := time.Parse("2006-01-02T15:04", x.Date); e != nil || x.Date < day || x.Capacity <= 0 {
				return bad
			}
		default:
			return bad
		}
		s.Catalog = append(s.Catalog, x)
		return nil
	}
	if q.Action == "saleStatus" {
		for i := range s.Sales {
			o := &s.Sales[i]
			if o.ID != q.Target {
				continue
			}
			if has([]string{"Paid", "Shipped", "Refunded"}, q.Name) {
				q.End = strings.TrimSpace(q.End)
				if q.End == "" {
					return bad
				}
				for _, x := range s.Sales {
					if x.Payment == q.End || x.Refund == q.End {
						return bad
					}
				}
			}
			switch q.Name {
			case "Paid":
				if o.Status != "Reserved" {
					return bad
				}
				o.Payment = q.End
				o.Points = o.Total / 10000
			case "Cancelled":
				if o.Status != "Reserved" {
					return bad
				}
			case "Refunded":
				if !has([]string{"Paid", "Shipped", "Completed"}, o.Status) {
					return bad
				}
				o.Points = 0
				o.Refund = q.End
			case "Shipped":
				if o.Status != "Paid" || o.Kind != "Product" {
					return bad
				}
				o.Tracking = q.End
			case "Completed":
				if o.Status != "Shipped" && !(o.Status == "Paid" && has([]string{"Event", "Appointment"}, o.Kind)) {
					return bad
				}
			case "Returned":
				if o.Kind != "Rental" || o.Status != "Paid" {
					return bad
				}
			default:
				return bad
			}
			if has([]string{"Refunded", "Cancelled", "Returned"}, q.Name) && has([]string{"Product", "Rental"}, o.Kind) {
				for _, x := range s.Catalog {
					if x.ID == o.Item {
						s.move(o.ID, x.SKU, x.Lot, "", x.Location, me, now, o.Qty)
					}
				}
			}
			o.Status = q.Name
			return nil
		}
		return bad
	}
	for i, x := range s.Catalog {
		if x.ID != q.Target {
			continue
		}
		if q.Action == "publish" {
			s.Catalog[i].Active = !x.Active
			return nil
		}
		if portal {
			q.Name = me
		}
		if !x.Active || strings.TrimSpace(q.Name) == "" || q.Amount <= 0 || x.Price <= 0 || q.Amount > 100000000000000/x.Price {
			return bad
		}
		o := Sale{ID: rand.Text(), Item: x.ID, Title: x.Title, Kind: x.Kind, Customer: q.Name, Date: day, Status: "Reserved", Operator: me, Qty: q.Amount, Total: q.Amount * x.Price}
		if x.Kind == "Product" || x.Kind == "Rental" {
			if x.Kind == "Rental" {
				if !validDate(q.End) || q.End < day {
					return bad
				}
				o.Due = q.End
			}
			if s.onhand(x.SKU, x.Lot, x.Location) < q.Amount {
				return bad
			}
			s.move(o.ID, x.SKU, x.Lot, x.Location, "", me, now, q.Amount)
		} else {
			left := x.Capacity
			for _, a := range s.Sales {
				if a.Item == x.ID && !has([]string{"Cancelled", "Refunded"}, a.Status) {
					left -= a.Qty
				}
			}
			if left < q.Amount || x.Date < day {
				return bad
			}
		}
		s.Sales = append(s.Sales, o)
		return nil
	}
	return bad
}
