import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { test, expect, vi, beforeEach } from "vitest";
import { AuthProvider } from "./context/AuthContext";
import App from "./App";

beforeEach(() => {
  localStorage.clear();
});

test("login form renders password visibility control", async () => {
  render(<MemoryRouter initialEntries={["/login"]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
  expect(screen.getByRole("button", { name: "Show password" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Show password" }));
  expect(screen.getByRole("button", { name: "Hide password" })).toBeInTheDocument();
});

test("landing page provides register navigation", () => {
  render(<MemoryRouter initialEntries={["/"]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
  expect(screen.getByRole("link", { name: "Create your account" })).toBeInTheDocument();
});

test("login provides forgot-password navigation", () => {
  render(<MemoryRouter initialEntries={["/login"]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
  expect(screen.getByRole("link", { name: "Forgot password?" })).toBeInTheDocument();
});

test("temporary network failure preserves a cached authenticated session", async () => {
  localStorage.setItem("swm_token", "x.eyJzdWIiOiIxIiwicm9sZSI6IlVTRVIifQ.x");
  localStorage.setItem("swm_user", JSON.stringify({ id:"1", name:"Test User", email:"test@example.com", role:"USER" }));
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Network unavailable")));
  render(<MemoryRouter initialEntries={["/profile"]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
  expect(await screen.findByText("Profile & password")).toBeInTheDocument();
  expect(screen.queryByText("Welcome back")).not.toBeInTheDocument();
  vi.unstubAllGlobals();
});

test("authenticated admin can open Admin Management and create an account", async () => {
  const admin = { id:"admin-1", name:"Main Admin", email:"admin@example.com", role:"ADMIN" };
  localStorage.setItem("swm_token", "x.eyJzdWIiOiJhZG1pbi0xIiwicm9sZSI6IkFETUlOIn0.x");
  localStorage.setItem("swm_user", JSON.stringify(admin));
  const fetchMock = vi.fn(async (url, options = {}) => {
    if (url.endsWith("/auth/me")) {
      return { ok:true, json:async()=>({success:true,data:{user:admin}}) };
    }
    if (url.endsWith("/admin/accounts") && options.method === "POST") {
      return { ok:true, json:async()=>({success:true,data:{admin:{
        id:"admin-2", name:"Second Admin", email:"second@example.com", role:"ADMIN", isActive:true
      }}}) };
    }
    if (url.endsWith("/admin/accounts")) {
      return { ok:true, json:async()=>({success:true,data:[{
        id:"admin-1", name:"Main Admin", email:"admin@example.com", role:"ADMIN", isActive:true
      }]}) };
    }
    throw new Error(`Unexpected request: ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  render(<MemoryRouter initialEntries={["/admin/manage"]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
  expect(await screen.findByRole("heading", { name:"Admin account management" })).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText("Name"), "Second Admin");
  await userEvent.type(screen.getByLabelText("Email"), "second@example.com");
  await userEvent.type(screen.getByLabelText("Temporary password"), "temporary123");
  await userEvent.type(screen.getByLabelText("Confirm temporary password"), "temporary123");
  await userEvent.click(screen.getByRole("button", { name:"Create administrator" }));
  expect(await screen.findByText("Administrator account created successfully.")).toBeInTheDocument();
  expect(screen.getByText("second@example.com")).toBeInTheDocument();
  vi.unstubAllGlobals();
});
