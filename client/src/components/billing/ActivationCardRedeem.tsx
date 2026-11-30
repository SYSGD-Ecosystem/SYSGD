import { useState, type FormEvent } from "react";
import { Ticket, CheckCircle2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export default function ActivationCardRedeem() {
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const redeem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!code.trim()) { toast.error("Introduce tu código de activación"); return; }
    setSubmitting(true);
    try {
      const response = await api.post<{ message: string; activation: { tier: string; durationMonths: number; expiresAt: string | null } }>("/api/activation-cards/redeem", { code });
      toast.success(`${response.data.message}: ${response.data.activation.tier.toUpperCase()} por ${response.data.activation.durationMonths} meses`);
      setCode("");
      window.setTimeout(() => window.location.reload(), 700);
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo activar el código";
      toast.error(message);
    } finally { setSubmitting(false); }
  };
  return <Card className="mx-auto max-w-2xl"><CardHeader><CardTitle className="flex items-center gap-2"><Ticket className="h-5 w-5" />Canjear tarjeta de activación</CardTitle><CardDescription>Introduce el código que recibiste para activar tu plan. Cada tarjeta puede utilizarse una sola vez.</CardDescription></CardHeader><CardContent><form onSubmit={(event) => void redeem(event)} className="space-y-4"><div className="space-y-2"><Label htmlFor="activation-code">Código de activación</Label><Input id="activation-code" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="SYSGD-XXXXXX-XXXXXX-XXXXXX" autoComplete="off" autoCapitalize="characters" maxLength={26} /></div><Button type="submit" disabled={submitting || !code.trim()} className="w-full">{submitting ? "Validando código..." : <><CheckCircle2 className="mr-2 h-4 w-4" />Activar mi plan</>}</Button></form></CardContent></Card>;
}
