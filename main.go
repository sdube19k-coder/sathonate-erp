package main

import (
	"crypto/rand"
	"database/sql"
	"encoding/json"
	"errors"
	"golang.org/x/crypto/bcrypt"
	"io"
	_ "modernc.org/sqlite"
	"net/http"
	"slices"
	"strings"
	"sync"
	"time"
)

type User struct {
	Name, Team, Role string
	Disabled         bool
}
type Account struct {
	User
	Hash string
}
type Deal struct {
	AccountID, LossReason                                                         string
	Source, CloseDate, ID, Owner, Client, Contact, Project, Stage, Progress, Next string
	Value                                                                         int64
}
type Shift struct{ Employee, Start, End string }
type Leave struct {
	Kind                         string
	Days                         int
	Employee, Start, End, Status string
}
type Bill struct {
	ApprovedBy                                                                         string `json:",omitempty"`
	ApprovedAt                                                                         string `json:",omitempty"`
	Revision                                                                           int    `json:",omitempty"`
	Seal                                                                               string `json:",omitempty"`
	Autograph                                                                          string `json:",omitempty"`
	GST                                                                                GST
	QuoteID                                                                            string
	Lines                                                                              []Line
	ID, DealID, Number, Date, Due, Description, Terms, Signer, Signed, Client, Contact string
	Qty, Rate, Discount, Tax, Total, Paid                                              int64
}
type Event struct{ When, Who, Action, Target string }
type State struct {
	Planning
	Duties     []Duty
	Plans      map[string]LeavePlan
	Executions []Execution
	Archives   map[string]string
	Reviews
	Extensions
	Signing
	Intelligence
	Factory
	Commerce
	Dispatch
	Compliance
	Factors map[string]Factor
	Stock
	Management
	Finance
	Personnel
	TaxProfile TaxProfile
	Business
	Workflow
	Operations
	Version int
	Users   map[string]Account
	Roles   map[string][]string
	Deals   []Deal
	Shifts  []Shift
	Leaves  []Leave
	Bills   []Bill
	History []Event
}
type Request struct {
	Duty                                                          Duty
	Plan                                                          LeavePlan
	Export                                                        ExportDetails
	Page                                                          Page
	Recipe                                                        Recipe
	Job                                                           Job
	Bid                                                           Bid
	Listing                                                       Listing
	Vehicle                                                       Vehicle
	Visit                                                         Visit
	Filing                                                        Filing
	Registration                                                  Registration
	Code, Secret, Recovery                                        string
	Purchase                                                      Purchase
	Movement                                                      Movement
	NewPassword                                                   string
	Posting                                                       Posting
	Vendor                                                        VendorBill
	Budget                                                        Budget
	Asset                                                         Asset
	Match                                                         BankMatch
	Profile                                                       TaxProfile
	Record                                                        Record
	Vacancy                                                       Vacancy
	Withheld                                                      int64
	Expense                                                       Expense
	Candidate                                                     Candidate
	PayRun                                                        PayRun
	Rule                                                          Rule
	Quote                                                         Quote
	Item                                                          Work
	Entry                                                         TimeEntry
	Action, Email, Password, Role, Name, Team, Target, Start, End string
	Permissions                                                   []string
	Deal                                                          Deal
	Bill                                                          Bill
	Amount                                                        int64
	Version                                                       int
}
type Session struct {
	Email   string
	Expires time.Time
}
type throttle struct {
	n     int
	until time.Time
}
type App struct {
	attempts map[string]throttle
	sync.Mutex
	db       *sql.DB
	sessions map[string]Session
}

var rights = []string{"Sales", "Delivery", "Finance", "Sign", "People", "Payroll", "Management", "Stores", "Commerce", "Dispatch", "Field", "Admin"}

func has(p []string, k string) bool { return slices.Contains(p, k) }
func validDate(d string) bool       { _, e := time.Parse(time.DateOnly, d); return e == nil }

var bad = errors.New("Invalid request or insufficient access")

func open(path string) *App {
	db, e := sql.Open("sqlite", path)
	if e != nil {
		panic(e)
	}
	db.SetMaxOpenConns(1)
	if _, e = db.Exec("CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY, body TEXT NOT NULL)"); e != nil {
		panic(e)
	}
	if _, e = db.Exec(archiveSchema); e != nil {
		panic(e)
	}
	return &App{db: db, attempts: map[string]throttle{}, sessions: map[string]Session{}}
}
func load(tx *sql.Tx) (State, error) {
	var raw string
	var s State
	e := tx.QueryRow("SELECT body FROM workspace WHERE id=1").Scan(&raw)
	if e == sql.ErrNoRows {
		s.Users = map[string]Account{}
		s.Roles = map[string][]string{"Sales": {"Sales"}, "Delivery": {"Delivery"}, "Finance": {"Finance"}, "Employee": {}, "HR": {"People"}}
	} else if e != nil {
		return s, e
	} else if e = decodeWorkspace(raw, &s); e != nil {
		return s, e
	}
	if s.Roles == nil || s.Users == nil {
		return s, bad
	}
	s.Roles["Owner"] = rights
	return s, nil
}
func (s *State) view(me string) map[string]any {
	if s.Portals[me] != "" {
		v := s.portalView(me)
		s.dispatchView(v, me)
		v["shop"] = s.commerceView(me)
		return v
	}
	u := s.Users[me].User
	p := s.Roles[u.Role]
	can := func(k string) bool { return has(p, k) }
	v := map[string]any{"me": me, "user": u, "permissions": p, "version": s.Version, "ops": s.operationsView(me)}
	var shifts []Shift
	var leaves []Leave
	for _, x := range s.Shifts {
		if x.Employee == me || can("People") {
			shifts = append(shifts, x)
		}
	}
	for _, x := range s.Leaves {
		if x.Employee == me || can("People") {
			leaves = append(leaves, x)
		}
	}
	v["shifts"] = shifts
	v["leaves"] = leaves
	if can("Admin") {
		users := map[string]User{}
		for k, a := range s.Users {
			users[k] = a.User
		}
		v["users"] = users
		v["roles"] = s.Roles
		v["history"] = s.History
		v["rights"] = rights
	}
	var deals []Deal
	for _, d := range s.Deals {
		if can("Sales") && owned(d, me) {
			deals = append(deals, d)
		} else if d.Stage == "Won" && (can("Delivery") || can("Finance") || can("Sign")) {
			if !can("Finance") {
				d.Value = 0
			}
			d.LossReason = ""
			d.Next = ""
			d.Source = ""
			d.CloseDate = ""
			deals = append(deals, d)
		}
	}
	if len(deals) > 0 {
		v["deals"] = deals
	}
	s.automationView(v, me)
	s.leaveView(v, me)
	s.rosterView(v, me)
	s.reviewView(v, me)
	s.planningView(v, me)
	s.extraView(v, me)
	s.workflowView(v, me)
	s.businessView(v, me)
	s.extendedView(v, me)
	s.managementView(v, me)
	s.intelligenceView(v, me)
	s.dispatchView(v, me)
	if can("Finance") || can("Sign") {
		v["archives"] = s.Archives
		v["bills"] = s.Bills
		v["pin"] = s.TrustedCertificate
		v["attestations"] = s.Attestations
		v["taxProfile"] = s.TaxProfile
	}
	if can("Finance") {
		v["compliance"] = s.Compliance
	}
	if can("Stores") || can("Finance") {
		v["stock"] = s.Stock
		v["factory"] = s.Factory
	}
	if can("Commerce") {
		v["shop"] = s.Commerce
	}
	return v
}
func (a *App) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	fail := func(n int) { http.Error(w, http.StatusText(n), n) }
	if r.Method != "POST" || r.Header.Get("X-ERP") != "1" || strings.Split(r.Header.Get("Content-Type"), ";")[0] != "application/json" {
		fail(400)
		return
	}
	var q Request
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 65536))
	if dec.Decode(&q) != nil || dec.Decode(new(any)) != io.EOF {
		fail(400)
		return
	}
	q.Email = strings.ToLower(strings.TrimSpace(q.Email))
	a.Lock()
	locked := true
	defer func() {
		if locked {
			a.Unlock()
		}
	}()
	tx, e := a.db.Begin()
	if e != nil {
		fail(500)
		return
	}
	defer tx.Rollback()
	s, e := load(tx)
	if e != nil {
		fail(500)
		return
	}
	now := time.Now()
	for k, x := range a.sessions {
		if !now.Before(x.Expires) {
			delete(a.sessions, k)
		}
	}
	sid := ""
	if c, e := r.Cookie("sid"); e == nil {
		sid = c.Value
	}
	me := a.sessions[sid].Email
	if s.Users[me].Disabled {
		me = ""
	}
	send := func(x any) { w.Header().Set("Content-Type", "application/json"); json.NewEncoder(w).Encode(x) }
	login := q.Action == "login"
	setup := q.Action == "setup"
	if q.Action == "logout" {
		delete(a.sessions, sid)
		me = ""
	}
	if login {
		for k, x := range a.attempts {
			if now.After(x.until) {
				delete(a.attempts, k)
			}
		}
		x := a.attempts[q.Email]
		if x.n >= 6 {
			fail(429)
			return
		}
		u := s.Users[q.Email]
		f := s.Factors[q.Email]
		if u.Disabled || bcrypt.CompareHashAndPassword([]byte(u.Hash), []byte(q.Password)) != nil || (f.Secret != "" && !f.consume(q.Code, now)) {
			if x.n == 0 {
				x.until = now.Add(5 * time.Minute)
			}
			x.n++
			a.attempts[q.Email] = x
			fail(401)
			return
		}
		delete(a.attempts, q.Email)
		me = q.Email
		if f.Secret != "" {
			s.Factors[me] = f
			if persist(tx, s) != nil {
				fail(500)
				return
			}
		}
	} else if setup && len(s.Users) == 0 {
		me = q.Email
	} else if me == "" {
		if q.Action != "read" && q.Action != "logout" {
			fail(401)
			return
		}
		send(map[string]bool{"setup": len(s.Users) == 0})
		return
	}
	p := s.Roles[s.Users[me].Role]
	switch q.Action {
	case "login", "read":
	case "archive":
		s.downloadArchive(w, tx, q.Target, me)
		return
	case "leadPreview":
		list, err := s.leads(q.Name, me)
		if err != nil {
			http.Error(w, err.Error(), 400)
			return
		}
		send(list)
		return
	case "factorSetup":
		if s.Factors[me].Secret != "" {
			fail(400)
			return
		}
		send(map[string]string{"secret": generateSecret(), "recovery": rand.Text()})
		return
	case "assist":
		prompt, e := s.prompt(q, me)
		if e != nil {
			fail(400)
			return
		}
		tx.Rollback()
		locked = false
		a.Unlock()
		txt, e := localDraft(r.Context(), prompt)
		a.Lock()
		locked = true
		if active := a.sessions[sid]; active.Email != me || !active.Expires.After(time.Now()) {
			fail(401)
			return
		}
		if e != nil {
			fail(503)
			return
		}
		send(map[string]string{"text": txt})
		return
	case "estimate":
		if !has(p, "Payroll") {
			fail(403)
			return
		}
		est, e := salaryEstimate(q.Amount, q.Withheld, q.Start)
		if e != nil {
			http.Error(w, e.Error(), 400)
			return
		}
		send(est)
		return
	case "canonical", "inv01":
		if !has(p, "Finance") && !has(p, "Sign") {
			fail(403)
			return
		}
		b, e := s.invoiceFor(q.Target)
		if e != nil {
			fail(400)
			return
		}
		doc := canonical(b)
		if q.Action == "inv01" {
			m, e := inv01(b, q.Export)
			if e != nil {
				http.Error(w, e.Error(), 400)
				return
			}
			doc, _ = json.Marshal(m)
		}
		send(map[string]string{"document": string(doc)})
		return
	default:
		if q.Version != s.Version {
			http.Error(w, "Refresh before saving changes", 409)
			return
		}
		if e = s.apply(q, me, now.Format(time.RFC3339)); e != nil {
			http.Error(w, e.Error(), 400)
			return
		}
		if q.Action == "sign" || q.Action == "archiveLegacy" {
			if e := storeArchive(tx, &s, q.Target); e != nil {
				http.Error(w, "Could not seal PDF. No changes saved.", 500)
				return
			}
		}
		s.Version++
		if persist(tx, s) != nil {
			fail(500)
			return
		}
		for k, x := range a.sessions {
			if (x.Email == me && k != sid && has([]string{"password", "enableMFA", "disableMFA", "revoke"}, q.Action)) || (x.Email == q.Target && has([]string{"assign", "toggle"}, q.Action)) {
				delete(a.sessions, k)
			}
		}
	}
	if login || setup {
		delete(a.sessions, sid)
		sid = rand.Text()
		a.sessions[sid] = Session{me, now.Add(8 * time.Hour)}
		http.SetCookie(w, &http.Cookie{Name: "sid", Value: sid, HttpOnly: true, SameSite: http.SameSiteStrictMode, Path: "/"})
	}
	v := s.view(me)
	v["mfa"] = s.Factors[me].Secret != ""
	n := 0
	for _, x := range a.sessions {
		if x.Email == me {
			n++
		}
	}
	v["sessions"] = n
	send(v)
}
