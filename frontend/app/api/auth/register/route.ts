import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createToken, sessionCookie } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!name || name.length > 100 || !validEmail || password.length < 8 || password.length > 128) {
      return NextResponse.json(
        { error: "Enter a valid name, email, and password of 8–128 characters." },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const result = db
      .prepare("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)")
      .run(name, email, passwordHash);
    const session = {
      userId: Number(result.lastInsertRowid),
      name,
      email,
      role: "EMPLOYEE"
    };
    const response = NextResponse.json({ user: session }, { status: 201 });
    response.cookies.set("session", await createToken(session), sessionCookie);
    return response;
  } catch (error) {
    if (String(error).includes("UNIQUE")) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }
    return NextResponse.json({ error: "Could not create account." }, { status: 500 });
  }
}
