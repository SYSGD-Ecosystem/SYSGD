import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Copy, Download, RefreshCw, Ticket } from "lucide-react";

type AffiliateUser = { id: string; name: string; email: string };
type Batch = { id: string; tier: "pro" | "vip"; duration_months: number; quantity: number; face_value_cup: string; affiliate_user_id: string | null; affiliate_name: string | null; affiliate_email: string | null; created_at: string; total_cards: number; available_cards: number; redeemed_cards: number };
type CardRecord = { id: string; code_prefix: string; tier: string; duration_months: number; face_value_cup: string; status: "available" | "redeemed" | "revoked"; redeemed_at: string | null; redeemed_by_name: string | null; redeemed_by_email: string | null };
type GeneratedBatch = { batchId: string; codes: string[] };

const dateLabel = (value: string) => new Date(value).toLocaleString("es-CU");
const downloadCsv = (codes: string[]) => {
  const csv = ["codigo", ...codes].map((value) => `"${value.replace(/"/g, '""')}"`).join("\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a"); link.href = url; link.download = "tarjetas-sysgd.csv"; link.click(); URL.revokeObjectURL(url);
};

export default function ActivationCardsPage() {
  const [quantity, setQuantity] = useState("20");
  const [tier, setTier] = useState<"pro" | "vip">("pro");
  const [durationMonths, setDurationMonths] = useState("3");
  const [faceValueCup, setFaceValueCup] = useState("650");
  const [affiliateUserId, setAffiliateUserId] = useState("");
  const [users, setUsers] = useState<AffiliateUser[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [cards, setCards] = useState<CardRecord[]>([]);
  const [selectedBatch, setSelectedBatch] = useState("");
  const [generated, setGenerated] = useState<GeneratedBatch | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [batchData, userData] = await Promise.all([
        apiFetch<{ batches: Batch[] }>("/api/activation-cards/admin/batches"),
        apiFetch<AffiliateUser[]>("/api/users"),
      ]);
      setBatches(batchData.batches);
      setUsers(userData.map((user) => ({ id: user.id, name: user.name, email: user.email })));
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudieron cargar los datos"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const loadCards = async (batchId: string) => {
    setSelectedBatch(batchId); setCards([]); setError(null);
    try {
      const data = await apiFetch<{ cards: CardRecord[] }>(`/api/activation-cards/admin/batches/${batchId}/cards`);
      setCards(data.cards);
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudieron cargar las tarjetas"); }
  };

  const createBatch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setLoading(true); setError(null); setSuccess(null); setGenerated(null);
    try {
      const result = await apiFetch<GeneratedBatch>("/api/activation-cards/admin/batches", {
        method: "POST", body: JSON.stringify({ quantity: Number(quantity), tier, durationMonths: Number(durationMonths), faceValueCup: Number(faceValueCup), affiliateUserId: affiliateUserId || null }),
      });
      setGenerated(result); setSuccess(`Lote creado. Se generaron ${result.codes.length} códigos.`); await loadData();
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo generar el lote"); }
    finally { setLoading(false); }
  };

  const copyCodes = async () => {
    if (!generated) return;
    await navigator.clipboard.writeText(generated.codes.join("\n"));
    setSuccess("Códigos copiados al portapapeles.");
  };

  return <div className="flex flex-col gap-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-foreground">Tarjetas de activación</h1><p className="text-muted-foreground">Genera códigos prepago y consulta su estado de uso.</p></div>
      <Button variant="outline" onClick={() => void loadData()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" />Actualizar</Button>
    </div>
    {error && <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
    {success && <div role="status" className="rounded-lg border border-green-500/40 bg-green-500/10 p-3 text-sm">{success}</div>}
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Ticket className="h-5 w-5" />Crear lote</CardTitle><CardDescription>Los códigos se muestran una sola vez al generarlos. Descárgalos antes de cerrar esta pantalla.</CardDescription></CardHeader>
        <CardContent><form className="grid gap-4 sm:grid-cols-2" onSubmit={(event) => void createBatch(event)}>
          <label className="grid gap-1 text-sm">Cantidad<Input type="number" min="1" max="500" value={quantity} onChange={(e) => setQuantity(e.target.value)} required /></label>
          <label className="grid gap-1 text-sm">Plan<select className="h-10 rounded-md border bg-background px-3" value={tier} onChange={(e) => setTier(e.target.value as "pro" | "vip")}><option value="pro">Pro</option><option value="vip">VIP</option></select></label>
          <label className="grid gap-1 text-sm">Duración<select className="h-10 rounded-md border bg-background px-3" value={durationMonths} onChange={(e) => setDurationMonths(e.target.value)}><option value="1">1 mes</option><option value="3">3 meses</option><option value="12">12 meses</option></select></label>
          <label className="grid gap-1 text-sm">Valor nominal (CUP)<Input type="number" min="0" step="0.01" value={faceValueCup} onChange={(e) => setFaceValueCup(e.target.value)} required /></label>
          <label className="grid gap-1 text-sm sm:col-span-2">Asignar a distribuidor (opcional)<select className="h-10 rounded-md border bg-background px-3" value={affiliateUserId} onChange={(e) => setAffiliateUserId(e.target.value)}><option value="">Sin distribuidor asignado</option>{users.map((user) => <option key={user.id} value={user.id}>{user.name} · {user.email}</option>)}</select></label>
          <div className="sm:col-span-2"><Button type="submit" disabled={loading} className="w-full">{loading ? "Generando..." : "Generar tarjetas"}</Button></div>
        </form></CardContent>
      </Card>
      <Card><CardHeader><CardTitle>Códigos generados</CardTitle><CardDescription>Guarda este archivo de forma segura. Por seguridad, el servidor conserva únicamente hashes.</CardDescription></CardHeader>
        <CardContent className="space-y-3">{generated ? <><p className="text-sm">Lote: <span className="font-mono">{generated.batchId}</span></p><div className="max-h-64 overflow-auto rounded-md border bg-muted/30 p-3 font-mono text-xs">{generated.codes.map((code) => <div key={code}>{code}</div>)}</div><div className="flex flex-wrap gap-2"><Button onClick={() => downloadCsv(generated.codes)}><Download className="mr-2 h-4 w-4" />Descargar CSV</Button><Button variant="outline" onClick={() => void copyCodes()}><Copy className="mr-2 h-4 w-4" />Copiar códigos</Button></div></> : <p className="text-sm text-muted-foreground">Todavía no has generado un lote en esta sesión.</p>}</CardContent>
      </Card>
    </div>
    <Card><CardHeader><CardTitle>Lotes existentes</CardTitle><CardDescription>Resumen de tarjetas generadas, disponibles y activadas.</CardDescription></CardHeader><CardContent className="space-y-3">{batches.length === 0 ? <p className="text-sm text-muted-foreground">No hay lotes registrados.</p> : batches.map((batch) => <div key={batch.id} className="flex flex-col gap-3 rounded-lg border p-4 md:flex-row md:items-center md:justify-between"><div className="space-y-1"><div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{batch.tier.toUpperCase()} · {batch.duration_months} meses</span><Badge variant="outline">{batch.face_value_cup} CUP</Badge></div><p className="text-xs text-muted-foreground">{batch.quantity} tarjetas · {dateLabel(batch.created_at)}</p><p className="text-xs text-muted-foreground">Distribuidor: {batch.affiliate_name ? `${batch.affiliate_name} (${batch.affiliate_email})` : "Sin asignar"}</p></div><div className="flex items-center gap-3 text-sm"><span>Disponibles: {batch.available_cards}</span><span>Activadas: {batch.redeemed_cards}</span><Button size="sm" variant="outline" onClick={() => void loadCards(batch.id)}>Ver tarjetas</Button></div></div>)}</CardContent></Card>
    {selectedBatch && <Card><CardHeader><CardTitle>Tarjetas del lote seleccionado</CardTitle><CardDescription>Los códigos completos no se pueden recuperar después de la generación.</CardDescription></CardHeader><CardContent className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-2">Código (prefijo)</th><th className="p-2">Estado</th><th className="p-2">Activado por</th><th className="p-2">Fecha</th></tr></thead><tbody>{cards.map((card) => <tr key={card.id} className="border-b"><td className="p-2 font-mono">{card.code_prefix}…</td><td className="p-2">{card.status === "redeemed" ? "Activada" : card.status === "revoked" ? "Anulada" : "Disponible"}</td><td className="p-2">{card.redeemed_by_name || card.redeemed_by_email || "—"}</td><td className="p-2">{card.redeemed_at ? dateLabel(card.redeemed_at) : "—"}</td></tr>)}</tbody></table></CardContent></Card>}
  </div>;
}
