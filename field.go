package main

import (
	"crypto/rand"
	"errors"
	"strings"
)

type Vehicle struct{ ID, Plate, Name, Due, Notes string }
type Visit struct {
	ID, DealID, Project, Kind, Employee, Address, Date, Title, Status, Notes, Vehicle, Approval, ApprovedBy string
	Stop, Revision                                                                                          int64
	Part                                                                                                    Part
	Location                                                                                                string
}
type Dispatch struct {
	Vehicles []Vehicle
	Visits   []Visit
}

func (s *State) dispatchView(v map[string]any, me string) {
	if id := s.Portals[me]; id != "" {
		var list []Visit
		for _, x := range s.Visits {
			if x.DealID == id && has([]string{"Review", "Signed"}, x.Status) {
				list = append(list, Visit{ID: x.ID, Title: x.Title, Notes: x.Notes, Date: x.Date, Status: x.Status, Approval: x.Approval})
			}
		}
		v["visits"] = list
		return
	}
	rights := s.Roles[s.Users[me].Role]
	if has(rights, "Dispatch") {
		v["dispatch"] = s.Dispatch
		staff := []string{}
		for k, u := range s.Users {
			if !u.Disabled && s.Portals[k] == "" && has(s.Roles[u.Role], "Field") {
				staff = append(staff, k)
			}
		}
		v["technicians"] = staff
		var projects []map[string]string
		for _, d := range s.Deals {
			if d.Stage == "Won" {
				projects = append(projects, map[string]string{"ID": d.ID, "Project": d.Project, "Client": d.Client})
			}
		}
		v["fieldProjects"] = projects
	} else if has(rights, "Field") {
		var list []Visit
		for _, x := range s.Visits {
			if x.Employee == me {
				list = append(list, x)
			}
		}
		v["dispatch"] = Dispatch{Visits: list}
	}
}
func (s *State) fieldAction(q Request, me, now string) error {
	can := func(k string) bool { return has(s.Roles[s.Users[me].Role], k) }
	bad := errors.New("Check dispatch permissions, visit status and schedule")
	switch q.Action {
	case "vehicle":
		v := q.Vehicle
		v.Plate = clean(v.Plate)
		if !can("Dispatch") || v.Plate == "" || strings.TrimSpace(v.Name) == "" || !validDate(v.Due) {
			return bad
		}
		for i, x := range s.Vehicles {
			if x.Plate == v.Plate {
				v.ID = x.ID
				s.Vehicles[i] = v
				return nil
			}
		}
		v.ID = rand.Text()
		s.Vehicles = append(s.Vehicles, v)
		return nil
	case "visit":
		x := q.Visit
		u, ok := s.Users[x.Employee]
		if !can("Dispatch") || !ok || u.Disabled || !has(s.Roles[u.Role], "Field") || x.Stop < 1 || x.Stop > 999 || !validDate(x.Date) || !has([]string{"Service", "Repair", "Maintenance"}, x.Kind) || strings.TrimSpace(x.Address) == "" || strings.TrimSpace(x.Title) == "" {
			return bad
		}
		if x.Vehicle != "" {
			found := false
			for _, v := range s.Vehicles {
				if v.Plate == x.Vehicle && v.Due >= x.Date {
					found = true
				}
			}
			if !found {
				return errors.New("Vehicle unavailable or service due")
			}
		}
		for _, v := range s.Visits {
			if v.Date == x.Date && v.Stop == x.Stop && (v.Employee == x.Employee || x.Vehicle != "" && v.Vehicle == x.Vehicle) {
				return errors.New("Stop already assigned")
			}
		}
		for _, d := range s.Deals {
			if d.ID == x.DealID && d.Stage == "Won" {
				s.Visits = append(s.Visits, Visit{ID: rand.Text(), DealID: d.ID, Project: d.Client + " / " + d.Project, Kind: x.Kind, Employee: x.Employee, Address: x.Address, Date: x.Date, Title: x.Title, Vehicle: x.Vehicle, Stop: x.Stop, Revision: 1, Status: "Scheduled"})
				return nil
			}
		}
	case "worksheet", "customerReview":
		for i := range s.Visits {
			v := &s.Visits[i]
			if v.ID != q.Target {
				continue
			}
			if q.Action == "customerReview" {
				if s.Portals[me] == "" || s.Portals[me] != v.DealID || v.Status != "Review" || strings.TrimSpace(q.End) == "" || !has([]string{"Signed", "Changes requested"}, q.Name) {
					return bad
				}
				v.Status = q.Name
				v.Approval = q.End
				v.ApprovedBy = me
				v.Revision++
				return nil
			}
			if !can("Field") || v.Employee != me || !has([]string{"Scheduled", "Changes requested", "In progress"}, v.Status) || !has([]string{"Review", "In progress"}, q.Name) || strings.TrimSpace(q.Visit.Notes) == "" {
				return bad
			}
			if q.Visit.Revision != v.Revision {
				return errors.New("A newer worksheet exists. Review the current notes before resubmitting")
			}
			p := q.Visit.Part
			if p.Qty != 0 {
				p.SKU = clean(p.SKU)
				p.Lot = clean(p.Lot)
				loc := clean(q.Visit.Location)
				if !can("Stores") || v.Part.Qty != 0 || p.Qty < 1 || loc == "" || s.onhand(p.SKU, p.Lot, loc) < p.Qty {
					return errors.New("Check Stores access, location, lot and unused part allocation")
				}
				s.move(v.ID, p.SKU, p.Lot, loc, "", me, now, p.Qty)
				v.Part = p
				v.Location = loc
			}
			v.Notes = q.Visit.Notes
			v.Status = q.Name
			v.Revision++
			return nil
		}
	}
	return bad
}
