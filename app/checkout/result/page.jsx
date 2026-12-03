"use client";
import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

// Mismo azul que la tienda. Antes era el rojo de la marca vieja.
const CORAL = "#2563EB";

const fmtCOP = n =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(n / 100);

function LoadingView() {
  return (
    <div style={pageWrap}>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <div
        style={{
          width: 52, height: 52,
          border: "4px solid #EDE8E2",
          borderTopColor: CORAL,
          borderRadius: "50%",
          animation: "spin 0.75s linear infinite",
          marginBottom: 20,
        }}
      />
      <p style={{ color: "#6B6560", fontSize: 16, fontFamily: "var(--font-dm-sans), sans-serif" }}>
        Verificando tu pago…
      </p>
    </div>
  );
}

function ResultContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const [status, setStatus] = useState("loading");
  const [info, setInfo] = useState({ reference: "", amount: 0 });
  const [pedido, setPedido] = useState(null);

  useEffect(() => {
    if (!id) { setStatus("error"); return; }

    fetch(`/api/checkout/verify?id=${encodeURIComponent(id)}`)
      .then(r => r.json())
      .then(data => {
        setInfo({ reference: data.reference ?? "", amount: data.amountInCents ?? 0 });
        if (data.status === "APPROVED") {
          // El pedido que guardó la tienda antes de ir a Wompi (mismo navegador).
          try {
            const guardado = JSON.parse(sessionStorage.getItem("sk_pedido_online") || "null");
            if (guardado?.reference === data.reference) {
              setPedido(guardado);
              if (guardado.deCarrito) localStorage.removeItem("sk_cart");
            }
          } catch {}
        }
        if (data.status === "APPROVED")      setStatus("approved");
        else if (data.status === "DECLINED") setStatus("declined");
        else                                 setStatus("error");
      })
      .catch(() => setStatus("error"));
  }, [id]);

  if (status === "loading") return <LoadingView />;

  if (status === "approved") {
    return (
      <div style={pageWrap}>
        <div style={{ ...circle, background: "#E8F5EE" }}>
          <span style={{ fontSize: 40, lineHeight: 1 }}>✓</span>
        </div>
        <h1 style={title}>¡Pago exitoso!</h1>
        <p style={subtitle}>
          Recibimos tu pago. Envíanos tu pedido por WhatsApp para coordinar la entrega.
        </p>
        <div style={infoBox}>
          <Row label="Referencia" value={info.reference} />
          <Row label="Total pagado" value={fmtCOP(info.amount)} />
          {pedido?.delivery && <Row label="Entrega" value={`${pedido.delivery.ciudad}, ${pedido.delivery.departamento}`} />}
        </div>
        <a
          href={mensajeWhatsApp(info, pedido)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => { try { sessionStorage.removeItem("sk_pedido_online"); } catch {} }}
          style={{
            display: "inline-block", marginBottom: 14,
            background: "#16A34A", color: "#fff",
            padding: "14px 30px", borderRadius: 28,
            fontWeight: 700, fontSize: 15,
            fontFamily: "var(--font-dm-sans), sans-serif",
            textDecoration: "none",
            boxShadow: "0 8px 24px rgba(22,163,74,0.30)",
          }}
        >
          📲 Enviar mi pedido por WhatsApp
        </a>
        <HomeButton label="Seguir comprando" secundario />
      </div>
    );
  }

  if (status === "declined") {
    return (
      <div style={pageWrap}>
        <div style={{ ...circle, background: "#FFF0EE" }}>
          <span style={{ fontSize: 40, lineHeight: 1 }}>✗</span>
        </div>
        <h1 style={title}>Pago rechazado</h1>
        <p style={subtitle}>
          Tu pago no pudo procesarse. Verifica los datos de tu tarjeta e intenta de nuevo.
        </p>
        <HomeButton label="Intentar de nuevo" />
      </div>
    );
  }

  return (
    <div style={pageWrap}>
      <div style={{ fontSize: 64, marginBottom: 20 }}>⚠️</div>
      <h1 style={title}>Algo salió mal</h1>
      <p style={subtitle}>
        No pudimos verificar tu pago. Si se realizó el cobro, contáctanos y lo resolvemos.
      </p>
      <HomeButton label="Volver a la tienda" />
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #EDE8E2" }}>
      <span style={{ color: "#6B6560", fontSize: 14, fontFamily: "var(--font-dm-sans), sans-serif" }}>{label}</span>
      <span style={{ fontWeight: 700, fontSize: 14, color: "#1A1A1A", fontFamily: "var(--font-dm-sans), sans-serif" }}>{value}</span>
    </div>
  );
}

const WHATSAPP_TIENDA = "573225306651";
const SEP = "━━━━━━━━━━━━━━━━━━";
const pesos = n => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);

/** Mensaje de WhatsApp con el pedido pagado y sus datos de entrega. */
function mensajeWhatsApp(info, pedido) {
  let msg = `¡Hola! Acabo de *pagar en línea* un pedido en *Tienda S&K* 🛒\n\n`;
  msg += `🧾 *Referencia:* ${info.reference}\n`;
  msg += `💳 *Pagado con Wompi:* ${fmtCOP(info.amount)}\n`;
  if (pedido) {
    const lineas = pedido.items.map(i => `  • ${i.quantity}x ${i.name} — ${pesos(i.price * i.quantity)}`).join("\n");
    msg += `\n${SEP}\n🛒 *PRODUCTOS*\n${SEP}\n${lineas}\n`;
    if (pedido.coupon) msg += `\n🏷 Cupón: *${pedido.coupon}*`;
    if (pedido.adultos) msg += `\n📦 *Empaque discreto, por favor*`;
    const d = pedido.delivery;
    if (d) {
      msg += `\n\n${SEP}\n📋 *DATOS DE ENTREGA*\n${SEP}\n\n`;
      msg += `👤 *Nombre:* ${d.nombre}\n📱 *Teléfono:* ${d.telefono}\n`;
      if (d.correo) msg += `📧 *Correo:* ${d.correo}\n`;
      msg += `\n📍 *Dirección:* ${d.direccion}\n`;
      if (d.referencia) msg += `🏠 *Referencia:* ${d.referencia}\n`;
      msg += `🌇 *Ciudad:* ${d.ciudad}\n📌 *Departamento:* ${d.departamento}\n`;
      if (d.adicional) msg += `💬 *Info adicional:* ${d.adicional}\n`;
      if (d.notas) msg += `\n📝 *Notas del pedido:* ${d.notas}\n`;
    }
  }
  return `https://wa.me/${WHATSAPP_TIENDA}?text=${encodeURIComponent(msg)}`;
}

function HomeButton({ label, secundario }) {
  return (
    <Link
      href="/"
      style={{
        display: "inline-block",
        background: secundario ? "transparent" : CORAL,
        color: secundario ? "#475569" : "#fff",
        border: secundario ? "1.5px solid #CBD5E1" : "none",
        padding: "13px 36px", borderRadius: 28,
        fontWeight: 700, fontSize: 15,
        fontFamily: "var(--font-dm-sans), sans-serif",
        textDecoration: "none",
        boxShadow: secundario ? "none" : "0 8px 24px rgba(37,99,235,0.30)",
      }}
    >
      {label}
    </Link>
  );
}

const pageWrap = {
  minHeight: "100vh",
  display: "flex", flexDirection: "column",
  alignItems: "center", justifyContent: "center",
  padding: "24px", textAlign: "center",
  background: "#FDFAF7",
};

const circle = {
  width: 88, height: 88, borderRadius: "50%",
  display: "flex", alignItems: "center", justifyContent: "center",
  marginBottom: 24,
};

const title = {
  fontSize: 28, fontWeight: 800, color: "#1A1A1A",
  marginBottom: 12, fontFamily: "var(--font-dm-sans), sans-serif",
};

const subtitle = {
  color: "#6B6560", fontSize: 16, lineHeight: 1.65,
  marginBottom: 28, maxWidth: 420,
  fontFamily: "var(--font-dm-sans), sans-serif",
};

const infoBox = {
  background: "#F5F0EA", borderRadius: 16,
  padding: "4px 20px", marginBottom: 28,
  width: "100%", maxWidth: 400,
};

export default function CheckoutResultPage() {
  return (
    <Suspense fallback={<LoadingView />}>
      <ResultContent />
    </Suspense>
  );
}
