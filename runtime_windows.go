package main

import (
	"log"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"time"
)

func startLocalModel() func() {
	noop := func() {}
	root, e := filepath.Abs(".cache")
	if e != nil {
		return noop
	}
	models := filepath.Join(root, "models")
	if _, e = os.Stat(filepath.Join(models, "manifests", "registry.ollama.ai", "library", "qwen2.5", "1.5b")); e != nil {
		return noop
	}
	conn, e := net.DialTimeout("tcp", "127.0.0.1:11453", time.Second)
	if e == nil {
		conn.Close()
		return noop
	}
	exe := filepath.Join(os.Getenv("LOCALAPPDATA"), "Programs", "Ollama", "ollama.exe")
	if _, e = os.Stat(exe); e != nil {
		return noop
	}
	c := exec.Command(exe, "serve")
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	for _, v := range os.Environ() {
		if !strings.HasPrefix(strings.ToUpper(v), "OLLAMA_") {
			c.Env = append(c.Env, v)
		}
	}
	c.Env = append(c.Env, "OLLAMA_HOST=127.0.0.1:11453", "OLLAMA_MODELS="+models, "OLLAMA_NO_CLOUD=1", "OLLAMA_KEEP_ALIVE=2m", "TEMP="+root, "TMP="+root)
	if e = c.Start(); e != nil {
		log.Print("Assistant unavailable")
		return noop
	}
	go c.Wait()
	return func() { _ = c.Process.Kill() }
}
