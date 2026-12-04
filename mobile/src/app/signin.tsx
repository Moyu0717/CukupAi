import { router } from "expo-router";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Body, Button, Card, H1, Label, PH, Screen, s } from "@/components/ui";
import { supabase, api } from "@/lib/supabase";
import { useT } from "@/lib/i18n";
import { C } from "@/lib/theme";

// Email + password (magic links are awkward inside a native app).
export default function SignIn() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setMsg(null);
    const fn = mode === "signin" ? supabase.auth.signInWithPassword : supabase.auth.signUp;
    try {
      const { data, error } = await fn.call(supabase.auth, { email: email.trim(), password });
      if (error) return setMsg(error.message);
      if (!data.session) return setMsg(t.siCreated);
      router.replace("/");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : t.siSomethingWrong);
    } finally {
      setBusy(false);
    }
  }

  async function forgotPassword() {
    setMsg(null);
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      setMsg(t.siTypeEmail);
      return;
    }
    setBusy(true);
    try {
      await api.forgotPassword(email.trim());
      setMsg(t.siResetSent);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : t.siSomethingWrong);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <H1>CukupAI</H1>
      <Body soft>{t.siTagline}</Body>
      <Card>
        <View style={{ gap: 4 }}>
          <Label>{t.siEmailLabel}</Label>
          <TextInput style={s.input} placeholder={t.siEmailPh} placeholderTextColor={PH} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
        </View>
        <View style={{ gap: 4 }}>
          <Label>{t.siPasswordLabel}</Label>
          <TextInput style={s.input} placeholder={t.siPasswordPh} placeholderTextColor={PH} secureTextEntry value={password} onChangeText={setPassword} />
        </View>
        {msg && <Text style={{ color: C.risk }}>{msg}</Text>}
        <Button title={mode === "signin" ? t.siSignIn : t.siSignUp} onPress={submit} disabled={busy || !email || password.length < 6} />
        {mode === "signin" && <Button variant="ghost" title={t.siForgot} onPress={forgotPassword} disabled={busy} />}
        <Button variant="ghost" title={mode === "signin" ? t.siNewHere : t.siHaveAccount} onPress={() => setMode(mode === "signin" ? "signup" : "signin")} />
      </Card>
    </Screen>
  );
}
