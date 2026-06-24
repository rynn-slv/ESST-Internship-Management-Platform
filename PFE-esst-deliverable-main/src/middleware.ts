import { NextResponse } from "next/server";
import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth;
  const session = req.auth;

  const isPublicRoute = 
    nextUrl.pathname === "/login" ||
    nextUrl.pathname === "/register" ||
    nextUrl.pathname === "/reset-password" ||
    nextUrl.pathname === "/forgot-password";
  
  const isApiAuthRoute = nextUrl.pathname.startsWith("/api/auth");
  const isApiPublicRoute = (nextUrl.pathname === "/api/registrations" && req.method === "POST") || 
                           nextUrl.pathname.startsWith("/api/public");

  if (isApiAuthRoute || isApiPublicRoute) return NextResponse.next();

  if (isPublicRoute && nextUrl.pathname !== "/reset-password") {
    if (isLoggedIn) {
      const role = session?.user?.role;
      return NextResponse.redirect(new URL(`/${role?.toLowerCase() || ""}`, nextUrl));
    }

    
    const res = NextResponse.next();
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.headers.set("Pragma", "no-cache");
    return res;
  }

  if (nextUrl.pathname === "/") {
    return NextResponse.next();
  }

  if (!isLoggedIn) {
    const loginUrl = new URL("/login", nextUrl.origin);
    loginUrl.searchParams.set("callbackUrl", nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  

  if (!session?.user?.isActive) {
    return NextResponse.redirect(new URL("/login?error=Account deactivated", nextUrl));
  }

  const role = session?.user?.role;
  const path = nextUrl.pathname;

  if (path.startsWith("/admin") && role !== "ADMIN") {
    return NextResponse.redirect(new URL("/login", nextUrl.origin));
  }
  if (path.startsWith("/teacher") && role !== "TEACHER") {
    return NextResponse.redirect(new URL("/login", nextUrl.origin));
  }
  if (path.startsWith("/company") && role !== "COMPANY") {
    return NextResponse.redirect(new URL("/login", nextUrl.origin));
  }
  if (path.startsWith("/student") && role !== "STUDENT") {
    return NextResponse.redirect(new URL("/login", nextUrl.origin));
  }

  
  
  const res = NextResponse.next();
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.headers.set("Pragma", "no-cache");
  res.headers.set("Expires", "0");
  return res;
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.jpg$|.*\\.jpeg$|.*\\.svg$|.*\\.gif$|.*\\.webp$).*)"],
};
