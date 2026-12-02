import { router } from "expo-router";
import { useState } from "react";
import { Text, TextInput } from "react-native";
import { Body, Button, Card, H1, Screen, s } from "@/components/ui";
import { supabase, api } from "@/lib/supabase";
import { C } from "@/lib/theme";

// Email + password (magic links are awkward inside a native app).
export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setMsg(null);
    const fn = mode === "signin" ? supabase.auth.signInWithPassword : supabase.auth.signUp;
    const { data, error } = await fn.call(supabase.auth, { email: email.trim(), password });
    setBusy(false);
    if (error) return setMsg(error.message);
    if (!data.session) return setMsg("Account created. Please sign in.");
    router.replace("/");
  }

  async function forgotPassword() {
    setMsg(null);
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      setMsg("Type your email above first.");
      return;
    }
    setBusy(true);
    try {
      await api.forgotPassword(email.trim());
      setMsg("If an account exists for that email, we've sent a reset link. Open it, set a new password, then sign in here.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <H1>CukupAI</H1>
      <Body soft>Your money lifeline until the next allowance.</Body>
      <Card>
        <TextInput style={s.input} placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
        <TextInput style={s.input} placeholder="Password (min 6)" secureTextEntry value={password} onChangeText={setPassword} />
        {msg && <Text style={{ color: C.risk }}>{msg}</Text>}
        <Button title={mode === "signin" ? "Sign in" : "Create account"} onPress={submit} disabled={busy || !email || password.length < 6} />
        {mode === "signin" && <Button variant="ghost" title="Forgot password?" onPress={forgotPassword} disabled={busy} />}
        <Button variant="ghost" title={mode === "signin" ? "New here? Create an account" : "Have an account? Sign in"} onPress={() => setMode(mode === "signin" ? "signup" : "signin")} />
      </Card>
    </Screen>
  );
}
