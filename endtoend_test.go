package main

import (
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
)

func TestEndToEnd(t *testing.T) {
	if os.Getenv("ERP_E2E") != "1" {
		t.Skip("requires built dist and Edge")
	}
	for _, group := range []string{"people", "sales", "stock", "finance", "access", "world", "planning"} {
		t.Run(group, func(t *testing.T) {
			dir := t.TempDir()
			path := filepath.Join(dir, "isolated.db")
			a := open(path)
			defer a.db.Close()
			srv := httptest.NewUnstartedServer(nil)
			srv.Config.Handler = routesAt(a, srv.Listener.Addr().String())
			srv.Start()
			defer srv.Close()
			cmd := exec.Command("node", "endtoend.cjs", srv.URL, group)
			out, e := cmd.CombinedOutput()
			t.Log(string(out))
			if e != nil {
				t.Fatal(e)
			}
			if e = verify(path); e != nil {
				t.Fatal(e)
			}
		})
	}
}
