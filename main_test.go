package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
)

func TestWorkflow(t *testing.T) {
	path := filepath.Join(t.TempDir(), "test.db")
	a := open(path)
	defer func() { a.db.Close() }()
	var cookie *http.Cookie
	version := 0
	call := func(q Request, status int) map[string]any {
		t.Helper()
		q.Version = version
		raw, _ := json.Marshal(q)
		r := httptest.NewRequest("POST", "/api", bytes.NewReader(raw))
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("X-ERP", "1")
		if cookie != nil {
			r.AddCookie(cookie)
		}
		w := httptest.NewRecorder()
		a.ServeHTTP(w, r)
		if w.Code != status {
			t.Fatalf("%s %d %s", q.Action, w.Code, w.Body.String())
		}
		if status != 200 {
			return nil
		}
		if cs := w.Result().Cookies(); len(cs) > 0 {
			cookie = cs[0]
		}
		var v map[string]any
		json.Unmarshal(w.Body.Bytes(), &v)
		if n, ok := v["version"].(float64); ok {
			version = int(n)
		}
		return v
	}
	const pass = "example-test-password"
	owner := Request{Action: "setup", Email: "test@example.org", Name: "Test", Password: pass}
	call(owner, 200)
	call(owner, 400)
	call(Request{Action: "in"}, 200)
	call(Request{Action: "in"}, 400)
	call(Request{Action: "out"}, 200)
	call(Request{Action: "leave", Start: "2027-01-10", End: "2027-01-11"}, 200)
	call(Request{Action: "Approved", Start: "2027-01-10", Target: owner.Email}, 400)
	d := Deal{Client: "Client", Contact: "Contact", Project: "Site", Stage: "Won"}
	v := call(Request{Action: "deal", Deal: d}, 200)
	id := v["deals"].([]any)[0].(map[string]any)["ID"].(string)
	call(Request{Action: "progress", Target: id, Name: "Development"}, 200)
	b := Bill{DealID: id, Number: "A", Description: "Service", Date: "2027-01-01", Due: "2027-01-10", Qty: 2, Rate: 500000, Discount: 100000, Tax: 1000}
	v = call(Request{Action: "bill", Bill: b}, 200)
	call(Request{Action: "bill", Bill: b}, 400)
	bill := v["bills"].([]any)[0].(map[string]any)
	if bill["Total"] != float64(990000) {
		t.Fatal(bill)
	}
	b.ID = bill["ID"].(string)
	call(Request{Action: "sign", Target: b.ID, Password: pass}, 200)
	call(Request{Action: "bill", Bill: b}, 400)
	call(Request{Action: "pay", Target: b.ID, Amount: 200000}, 200)
	call(Request{Action: "pay", Target: b.ID, Amount: 790001}, 400)
	emp := Request{Action: "enroll", Email: "emp@example.org", Name: "Employee", Role: "Employee", Password: pass}
	call(emp, 200)
	call(Request{Action: "logout"}, 200)
	emp.Action = "login"
	v = call(emp, 200)
	if v["bills"] != nil || v["users"] != nil || v["deals"] != nil {
		t.Fatal("data exposed")
	}
	call(Request{Action: "deal", Deal: d}, 400)
	a.db.Close()
	a = open(path)
	owner.Action = "login"
	v = call(owner, 200)
	if v["bills"].([]any)[0].(map[string]any)["Paid"] != float64(200000) {
		t.Fatal("lost receipt")
	}
}
