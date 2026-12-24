package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestAdministrationBoundaries(t *testing.T) {
	s := fixture()
	s.Roles["Staff"] = []string{"Finance"}
	profile := Request{Action: "profile", Profile: TaxProfile{LegalName: "Demo", Address: "Office", Registration: "Unregistered", State: "27"}}
	check(t, &s, "staff", profile, false)
	check(t, &s, "owner", profile, true)
	check(t, &s, "owner", Request{Action: "role", Role: "Staff", Permissions: []string{"Admin"}}, false)
	check(t, &s, "owner", Request{Action: "assign", Target: "staff", Role: "Owner"}, false)
	check(t, &s, "staff", Request{Action: "contactLog", Target: "d", Start: "2026-12-17T12:00", Name: "Connected"}, false)
	if len(s.History) != 1 {
		t.Fatal("unexpected audit history")
	}
}

func TestConcurrentWritesAndProtectedRecovery(t *testing.T) {
	dir := t.TempDir()
	a := open(filepath.Join(dir, "original.db"))
	defer a.db.Close()
	var session *http.Cookie
	call := func(q Request, origin string) *httptest.ResponseRecorder {
		data, _ := json.Marshal(q)
		req := httptest.NewRequest("POST", "http://"+address+"/api", bytes.NewReader(data))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-ERP", "1")
		req.Header.Set("Origin", origin)
		if session != nil {
			req.AddCookie(session)
		}
		w := httptest.NewRecorder()
		routes(a).ServeHTTP(w, req)
		return w
	}
	const origin = "http://" + address
	setup := Request{Action: "setup", Name: "Local", Email: "local@example.org", Password: "Only-for-testing-123"}
	if call(setup, "https://example.org").Code != 403 {
		t.Fatal("foreign origin allowed")
	}
	response := call(setup, origin)
	if response.Code != 200 {
		t.Fatal(response.Body)
	}
	session = response.Result().Cookies()[0]
	if !session.HttpOnly || session.SameSite != http.SameSiteStrictMode {
		t.Fatal("cookie flags")
	}
	q := Request{Action: "in", Version: 1}
	results := make(chan int, 2)
	for range 2 {
		go func() { results <- call(q, origin).Code }()
	}
	got := map[int]int{}
	for range 2 {
		got[<-results]++
	}
	if got[200] != 1 || got[409] != 1 {
		t.Fatal(got)
	}
	path := filepath.Join(dir, "copy.db")
	if e := a.backup(path); e != nil {
		t.Fatal(e)
	}
	raw, e := os.ReadFile(path)
	if e != nil || bytes.Contains(raw, []byte(setup.Email)) {
		t.Fatal("invalid protected snapshot")
	}
	recovered := open(path)
	defer recovered.db.Close()
	tx, e := recovered.db.Begin()
	if e != nil {
		t.Fatal(e)
	}
	defer tx.Rollback()
	s, e := load(tx)
	if e != nil || s.Version != 2 || len(s.Shifts) != 1 || len(s.History) != 2 {
		t.Fatal("stale write or incomplete restore", e)
	}
	partial := filepath.Join(dir, "partial.db")
	if e = os.WriteFile(partial, raw[:len(raw)/2], 0600); e != nil {
		t.Fatal(e)
	}
	if verify(partial) == nil {
		t.Fatal("truncated backup accepted")
	}
}
