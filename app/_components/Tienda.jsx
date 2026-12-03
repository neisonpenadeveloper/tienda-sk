"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Image, { getImageProps } from "next/image";
import { createClient } from "@supabase/supabase-js";
import { ShoppingBag, Search, Heart, Menu, X, Star, Home, Sparkles, Smile, ArrowRight, Package, Truck, PlusCircle, LogOut, LogIn, Upload, Trash2, Minus, Plus, ChevronDown, Share2, Check, Pencil, Wrench, Droplets, Tag, ChefHat, Shirt, Laptop, Activity, PawPrint, LayoutGrid, EyeOff, Lock } from "lucide-react";
import Link from "next/link";

// ─── SUPABASE CLIENT ──────────────────────────────────────────────────────────
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  {
    auth: {
      flowType: "implicit",
      autoRefreshToken: true,
      detectSessionInUrl: true,
      persistSession: true,
    },
  }
);

// ─── BRAND ────────────────────────────────────────────────────────────────────
const CORAL       = "#2563EB";
const CORAL_LIGHT = "rgba(37,99,235,0.09)";
const BLUE        = "#0F172A";

// ─── TIPOGRAFÍA ───────────────────────────────────────────────────────────────
const F_DISPLAY = "var(--font-azonix), sans-serif";
const F_PRICE   = "var(--font-roboto), sans-serif";
const F_UI      = "var(--font-roboto), sans-serif";

// ─── ADMINISTRADORES ──────────────────────────────────────────────────────────
  const ADMIN_EMAILS = new Set([
    "pneisonestiven@gmail.com",
    "syktiendaenlinea@gmail.com", 
  ]);

// ─── CUPONES ──────────────────────────────────────────────────────────────────
// Ya no hay cupones escritos aquí. Los que había (BIENVENIDO, SK15, PROMO20)
// viajaban dentro del JavaScript de la página: cualquiera podía leerlos, y no
// se podían desactivar sin volver a publicar la tienda.
//
// Ahora viven en la tabla `coupons`, se gestionan desde el panel de admin y los
// valida el servidor en /api/coupon y /api/checkout.

// ─── PASARELA DE PAGO ─────────────────────────────────────────────────────────
// El botón de "Pagar ahora mismo" solo se enseña si Wompi está configurado de
// verdad. Sin las llaves, /api/checkout responde 503 y el cliente se queda
// mirando un error después de haber decidido comprar; es mejor que hasta
// entonces vea el aviso de "próximamente" y se vaya por WhatsApp, que sí
// funciona.
//
// Basta con añadir NEXT_PUBLIC_WOMPI_PUBLIC_KEY (y WOMPI_INTEGRITY_SECRET, que
// usa el servidor) en Vercel: en el siguiente despliegue el botón aparece solo,
// sin tocar este archivo.
const WOMPI_LISTO = Boolean(process.env.NEXT_PUBLIC_WOMPI_PUBLIC_KEY);

// ─── MOCK DATA ────────────────────────────────────────────────────────────────
const CATEGORIES = [
  { id: "all",       label: "Todos",            icon: Sparkles },
  { id: "hogar",     label: "Hogar",            icon: Home },
  { id: "personal",  label: "Cuidado Personal", icon: Smile },
  { id: "juguetes",  label: "Juguetes",         icon: Package },
  { id: "favoritos", label: "Favoritos",        icon: Heart },
];

const EXTRA_CATEGORIES = [
  { id: "herramientas", label: "Herramientas",      icon: Wrench },
  { id: "aseo",         label: "Aseo",              icon: Droplets },
  { id: "accesorios",   label: "Accesorios",        icon: Tag },
  { id: "cocina",       label: "Cocina",            icon: ChefHat },
  { id: "moda",         label: "Moda y Ropa",       icon: Shirt },
  { id: "tecnologia",   label: "Tecnología",        icon: Laptop },
  { id: "salud",        label: "Salud y Bienestar", icon: Activity },
  { id: "mascotas",     label: "Mascotas",          icon: PawPrint },
];

const ALL_CATEGORIES = [...CATEGORIES, ...EXTRA_CATEGORIES];

// Sex Shop: vive en su propia sección (/sex-shop), con aviso de edad. Va aparte
// de ALL_CATEGORIES a propósito: así no sale en "Todos", en el buscador, en el
// carrusel ni al deslizar entre categorías de la tienda normal.
const ADULT_CAT  = { id: "adultos", label: "Sex Shop", icon: Lock };
const ADULT_PATH = "/sex-shop";
const esDeAdultos = (p) => p?.category === ADULT_CAT.id;

// ─── FOTOS OPTIMIZADAS ────────────────────────────────────────────────────────
// Las fotos de producto en Supabase son los originales tal cual se subieron
// (algunas de 3 MB). Solo la tarjeta del grid usaba <Image>; el carrusel, el
// buscador, el carrito y la ficha descargaban el original completo para
// dibujarlo a 44 o 130 px. foto() devuelve src/srcSet del optimizador de
// Next (WebP al tamaño justo, con caché en el CDN) y sirve en un <img> normal,
// así no se tocan los estilos ni los gestos táctiles de cada sitio.
//   ancho = px CSS a los que se dibuja (Next añade la versión 2x)
//   sizes = opcional, para imágenes que ocupan un % de la pantalla
function foto(src, ancho, sizes) {
  if (typeof src !== "string" || !src.startsWith("https://")) return { src };
  try {
    const { props } = getImageProps({ src, alt: "", width: ancho, height: ancho, sizes });
    return { src: props.src, srcSet: props.srcSet, sizes: props.sizes };
  } catch {
    return { src };
  }
}

// Reduce una foto antes de subirla: máx. 1600 px por lado y WebP (o JPEG si
// el navegador no sabe codificar WebP). Una foto de celular de 4 MB queda en
// ~200 KB sin diferencia visible. GIF se sube tal cual (perdería la animación)
// y si algo falla se sube el original, como antes.
const FOTO_MAX_LADO = 1600;
async function comprimirFoto(file) {
  if (file.type === "image/gif") return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, FOTO_MAX_LADO / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * k);
    canvas.height = Math.round(bmp.height * k);
    canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close?.();
    let blob = await new Promise(r => canvas.toBlob(r, "image/webp", 0.85));
    if (!blob || blob.type !== "image/webp") blob = await new Promise(r => canvas.toBlob(r, "image/jpeg", 0.85));
    if (!blob || blob.size >= file.size) return file;
    const ext = blob.type === "image/webp" ? "webp" : "jpg";
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + "." + ext, { type: blob.type });
  } catch {
    return file;
  }
}

// Sube una foto de producto (ya comprimida) y devuelve su URL pública.
// cacheControl largo: cada archivo tiene nombre único y nunca se reescribe.
async function subirFotoProducto(userId, original) {
  const file = await comprimirFoto(original);
  const ext = file.name.split(".").pop().toLowerCase();
  const fileName = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabase.storage
    .from("product-images")
    .upload(fileName, file, { cacheControl: "31536000", contentType: file.type });
  if (error) throw new Error(`no se pudo subir la foto "${original.name}" (${error.message})`);
  return supabase.storage.from("product-images").getPublicUrl(fileName).data.publicUrl;
}

const fmt = (n) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);

// Pone al día un carrito guardado en el navegador con los productos recién
// traídos de la base: precio, nombre, fotos y stock actuales, y fuera lo que ya
// no se vende. Sin esto, un carrito de hace semanas mandaba por WhatsApp precios
// viejos y productos que ya no existen.
function sincronizarCarrito(carrito, productos) {
  const porId = new Map(productos.map(p => [p.id, p]));
  const siguiente = [];
  for (const item of carrito) {
    const p = porId.get(item.id);
    if (!p || p.is_active === false || p.stock === 0) continue;
    const quantity = p.stock != null ? Math.min(item.quantity, p.stock) : item.quantity;
    siguiente.push({
      ...item,
      name: p.name, price: p.price, oldPrice: p.old_price ?? null,
      stock: p.stock, images: p.images ?? [], badge: p.badge, quantity,
    });
  }
  return JSON.stringify(siguiente) === JSON.stringify(carrito) ? carrito : siguiente;
}

// ─── PUBLISH PRODUCT MODAL ────────────────────────────────────────────────────
function PublishModal({ user, onClose, onPublished, defaultCategory = "hogar" }) {
  const [form, setForm] = useState({
    name: "",
    description: "",
    specifications: "",
    price: "",
    oldPrice: "",
    stock: "",
    category: defaultCategory,
    badge: "",
    badgeType: "none",
  });
  const [images, setImages]       = useState([]);
  const [previews, setPreviews]   = useState([]);
  const [loading, setLoading]     = useState(false);
  const [success, setSuccess]     = useState(false);
  const [error, setError]         = useState("");

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleImages = (e) => {
    const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    const MAX_SIZE      = 15 * 1024 * 1024; // 15 MB (se comprime antes de subir)
    const valid = Array.from(e.target.files)
      .filter(f => ALLOWED_TYPES.includes(f.type) && f.size <= MAX_SIZE)
      .slice(0, 5);
    const rejected = Array.from(e.target.files).length - valid.length;
    if (rejected > 0) setError(`${rejected} archivo(s) rechazado(s): solo JPG, PNG, WEBP o GIF de máximo 15 MB.`);
    setImages(valid);
    setPreviews(valid.map(f => URL.createObjectURL(f)));
  };

  const handleSubmit = async () => {
    setError("");

    // ── Validaciones de entrada ──────────────────────────────────────────────
    if (!form.name || !form.price || !form.stock) {
      setError("Por favor completa nombre, precio y stock.");
      return;
    }
    if (form.name.trim().length < 3) {
      setError("El nombre debe tener al menos 3 caracteres.");
      return;
    }
    if (form.name.length > 120) {
      setError("El nombre no puede superar 120 caracteres.");
      return;
    }
    if (form.description.length > 1000) {
      setError("La descripción no puede superar 1000 caracteres.");
      return;
    }
    const price = Number(form.price);
    const stock = Number(form.stock);
    if (!price || price <= 0 || price > 99_999_999) {
      setError("El precio debe ser un valor positivo válido.");
      return;
    }
    if (!Number.isInteger(stock) || stock <= 0 || stock > 9999) {
      setError("El stock debe ser un número entero entre 1 y 9999.");
      return;
    }
    if (form.badgeType === "descuento" && form.oldPrice) {
      if (Number(form.oldPrice) <= price) {
        setError("El precio original debe ser mayor al precio con descuento.");
        return;
      }
    }
    if (form.badgeType === "custom" && form.badge.length > 30) {
      setError("La etiqueta personalizada no puede superar 30 caracteres.");
      return;
    }
    // ────────────────────────────────────────────────────────────────────────

    setLoading(true);

    try {
      // 1. Subir imágenes a Supabase Storage
      const imageUrls = [];
      for (const file of images) {
        // Si una foto falla se lanza el error (antes se saltaba en silencio y
        // el producto se publicaba sin ella).
        imageUrls.push(await subirFotoProducto(user.id, file));
      }

      // 2. Determinar badge
      let badge = null;
      if (form.badgeType === "nuevo") badge = "Nuevo";
      if (form.badgeType === "descuento" && form.oldPrice) {
        const pct = Math.round((1 - Number(form.price) / Number(form.oldPrice)) * 100);
        badge = `− ${pct}%`;
      }
      if (form.badgeType === "custom" && form.badge) badge = form.badge;

      // 3. Guardar producto en DB
      const { error: dbError } = await supabase.from("products").insert({
        user_id:     user.id,
        name:        form.name,
        description: form.description,
        specifications: form.specifications || null,
        price:       Number(form.price),
        old_price:   form.badgeType === "descuento" && form.oldPrice ? Number(form.oldPrice) : null,
        stock:       Number(form.stock),
        category:    form.category,
        badge:       badge,
        images:      imageUrls,
        is_active:   true,
      });

      if (dbError) throw dbError;
      setSuccess(true);
      onPublished?.();
      setTimeout(() => { onClose(); }, 2000);
    } catch (err) {
      setError("Error al publicar: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    width: "100%",
    padding: "10px 14px",
    border: "1.5px solid #E0D8CC",
    borderRadius: "10px",
    fontFamily: "var(--font-roboto), sans-serif",
    fontSize: "14px",
    color: "#1A1A1A",
    background: "#fff",
    outline: "none",
    transition: "border 0.15s",
  };

  const labelStyle = {
    fontFamily: "var(--font-roboto), sans-serif",
    fontSize: "12px",
    fontWeight: 700,
    color: "#6B6560",
    letterSpacing: "0.5px",
    textTransform: "uppercase",
    marginBottom: "6px",
    display: "block",
  };

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 1000,
      background: "rgba(0,0,0,0.5)",
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: "16px",
    }}>
      <div style={{
        background: "#fff", borderRadius: "20px",
        width: "100%", maxWidth: "560px",
        maxHeight: "90vh", overflowY: "auto",
        padding: "32px",
        boxShadow: "0 24px 60px rgba(0,0,0,0.18)",
      }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "28px" }}>
          <div>
            <h2 style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "22px", fontWeight: 800, color: "#1A1A1A" }}>
              Publicar Producto
            </h2>
            <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#9B948E", marginTop: "4px" }}>
              Completa la información de tu producto
            </p>
          </div>
          <button onClick={onClose} style={{ background: "#F5F0EA", border: "none", borderRadius: "50%", width: "36px", height: "36px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <X size={16} />
          </button>
        </div>

        {success ? (
          <div style={{ textAlign: "center", padding: "40px 0" }}>
            <div style={{ fontSize: "48px", marginBottom: "16px" }}>🎉</div>
            <h3 style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "20px", fontWeight: 700, color: "#1A1A1A" }}>
              ¡Producto publicado!
            </h3>
            <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", color: "#9B948E", marginTop: "8px" }}>
              Tu producto ya está visible en la tienda.
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>

            {/* Nombre */}
            <div>
              <label style={labelStyle}>Nombre del producto *</label>
              <input
                name="name" value={form.name} onChange={handleChange}
                placeholder="Ej: Lámpara de madera natural"
                maxLength={120}
                style={inputStyle}
              />
            </div>

            {/* Descripción */}
            <div>
              <label style={labelStyle}>Descripción</label>
              <textarea
                name="description" value={form.description} onChange={handleChange}
                placeholder="Describe tu producto, materiales, dimensiones, etc."
                rows={3}
                maxLength={1000}
                style={{ ...inputStyle, resize: "vertical", lineHeight: 1.6 }}
              />
            </div>

            {/* Especificaciones */}
            <div>
              <label style={labelStyle}>Especificaciones</label>
              <textarea
                name="specifications" value={form.specifications} onChange={handleChange}
                placeholder="Material: plástico&#10;Dimensiones: 30x20x10 cm&#10;Peso: 500g&#10;Color: blanco"
                rows={4}
                maxLength={1000}
                style={{ ...inputStyle, resize: "vertical", lineHeight: 1.6 }}
              />
            </div>

            {/* Precio y stock */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div>
                <label style={labelStyle}>
                  {form.badgeType === "descuento" ? "Precio con descuento (lo que paga el cliente) *" : "Precio (COP) *"}
                </label>
                <input
                  name="price" value={form.price} onChange={handleChange}
                  type="number" placeholder="89000"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Stock (unidades) *</label>
                <input
                  name="stock" value={form.stock} onChange={handleChange}
                  type="number" placeholder="10"
                  style={inputStyle}
                />
              </div>
            </div>

            {/* Categoría */}
            <div>
              <label style={labelStyle}>Categoría</label>
              <select
                name="category" value={form.category} onChange={handleChange}
                style={{ ...inputStyle, cursor: "pointer" }}
              >
                <option value="hogar">🏠 Hogar</option>
                <option value="personal">✨ Cuidado Personal</option>
                <option value="juguetes">🧸 Juguetes</option>
                <option value="herramientas">🔧 Herramientas</option>
                <option value="aseo">💧 Aseo</option>
                <option value="accesorios">🏷️ Accesorios</option>
                <option value="cocina">🍳 Cocina</option>
                <option value="moda">👕 Moda y Ropa</option>
                <option value="tecnologia">💻 Tecnología</option>
                <option value="salud">💪 Salud y Bienestar</option>
                <option value="mascotas">🐾 Mascotas</option>
                <option value="adultos">🔒 Sex Shop (+18)</option>
              </select>
            </div>

            {/* Etiqueta/Badge */}
            <div>
              <label style={labelStyle}>Etiqueta de precio</label>
              <select
                name="badgeType" value={form.badgeType} onChange={handleChange}
                style={{ ...inputStyle, cursor: "pointer", marginBottom: "10px" }}
              >
                <option value="none">Sin etiqueta</option>
                <option value="nuevo">🆕 Nuevo</option>
                <option value="descuento">🏷️ Descuento (requiere precio anterior)</option>
                <option value="custom">✏️ Personalizada</option>
              </select>

              {form.badgeType === "descuento" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <label style={labelStyle}>Precio original sin descuento (el que se verá tachado)</label>
                  <input
                    name="oldPrice" value={form.oldPrice} onChange={handleChange}
                    type="number" placeholder="Ej: 120000"
                    style={inputStyle}
                  />
                  {form.price && form.oldPrice && (
                    <div style={{
                      background: "#F5F0EA", borderRadius: "10px", padding: "10px 14px",
                      display: "flex", alignItems: "center", gap: "8px",
                      fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px",
                    }}>
                      <span style={{ color: "#9B948E", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px" }}>VISTA PREVIA:</span>
                      <span style={{ fontWeight: 800, color: CORAL, fontSize: "15px" }}>
                        {new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(Number(form.price))}
                      </span>
                      <span style={{ color: "#9B948E", textDecoration: "line-through", fontSize: "12px" }}>
                        {new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(Number(form.oldPrice))}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {form.badgeType === "custom" && (
                <input
                  name="badge" value={form.badge} onChange={handleChange}
                  placeholder="Ej: Bestseller, Edición Limitada..."
                  maxLength={30}
                  style={inputStyle}
                />
              )}
            </div>

            {/* Fotos */}
            <div>
              <label style={labelStyle}>Fotos del producto (máx. 5)</label>
              <label style={{
                display: "flex", flexDirection: "column", alignItems: "center",
                justifyContent: "center", gap: "8px",
                border: `2px dashed ${CORAL}`,
                borderRadius: "12px", padding: "24px",
                cursor: "pointer", background: CORAL_LIGHT,
                transition: "all 0.15s",
              }}>
                <Upload size={24} color={CORAL} />
                <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: CORAL, fontWeight: 600 }}>
                  Haz clic para subir fotos
                </span>
                <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", color: "#9B948E" }}>
                  JPG, PNG hasta 15MB cada una
                </span>
                <input type="file" accept="image/*" multiple onChange={handleImages} style={{ display: "none" }} />
              </label>

              {/* Preview de imágenes */}
              {previews.length > 0 && (
                <div style={{ display: "flex", gap: "8px", marginTop: "12px", flexWrap: "wrap" }}>
                  {previews.map((url, i) => (
                    <img
                      key={i} src={url} alt={`preview-${i}`}
                      style={{ width: "72px", height: "72px", objectFit: "cover", borderRadius: "8px", border: "1px solid #EDE8E2" }}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Error */}
            {error && (
              <div style={{
                background: "#FFF0EE", border: `1px solid ${CORAL}`,
                borderRadius: "10px", padding: "12px 16px",
                fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: CORAL,
              }}>
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              onClick={handleSubmit}
              disabled={loading}
              style={{
                background: loading ? "#ccc" : CORAL,
                color: "#fff", border: "none", borderRadius: "28px",
                padding: "14px", width: "100%",
                fontFamily: "var(--font-roboto), sans-serif", fontSize: "15px", fontWeight: 700,
                cursor: loading ? "not-allowed" : "pointer",
                transition: "opacity 0.15s",
                display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
              }}
            >
              {loading ? "Publicando..." : (
                <>
                  <PlusCircle size={18} />
                  Publicar producto
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── EDIT PRODUCT MODAL ───────────────────────────────────────────────────────
function EditModal({ product, user, onClose, onSaved }) {
  const initBadgeType = () => {
    if (!product.badge) return "none";
    if (product.badge === "Nuevo") return "nuevo";
    if (product.oldPrice) return "descuento";
    return "custom";
  };

  const [form, setForm] = useState({
    name:        product.name        || "",
    description: product.description || "",
    specifications: product.specifications || "",
    price:       String(product.price    || ""),
    oldPrice:    String(product.oldPrice || ""),
    stock:       String(product.stock    ?? ""),
    category:    product.category    || "hogar",
    badge:       initBadgeType() === "custom" ? (product.badge || "") : "",
    badgeType:   initBadgeType(),
  });
  const [existingImgs, setExistingImgs] = useState(product.images || []);
  const [newImages, setNewImages]       = useState([]);
  const [newPreviews, setNewPreviews]   = useState([]);
  const [loading, setLoading]           = useState(false);
  const [success, setSuccess]           = useState(false);
  const [error, setError]               = useState("");

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleNewImages = (e) => {
    const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    const MAX_SIZE = 15 * 1024 * 1024; // se comprime antes de subir
    const slots = 5 - existingImgs.length;
    const valid = Array.from(e.target.files)
      .filter(f => ALLOWED_TYPES.includes(f.type) && f.size <= MAX_SIZE)
      .slice(0, slots);
    const rejected = Array.from(e.target.files).length - valid.length;
    if (rejected > 0) setError(`${rejected} archivo(s) rechazado(s): solo JPG/PNG/WEBP/GIF de máx 15 MB. Máximo 5 fotos en total.`);
    setNewImages(valid);
    setNewPreviews(valid.map(f => URL.createObjectURL(f)));
  };

  const removeExisting  = (idx) => setExistingImgs(prev => prev.filter((_, i) => i !== idx));
  const moveExisting    = (idx, dir) => setExistingImgs(prev => {
    const arr = [...prev];
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return prev;
    [arr[idx], arr[target]] = [arr[target], arr[idx]];
    return arr;
  });
  const removeNew      = (idx) => {
    setNewImages(prev    => prev.filter((_, i) => i !== idx));
    setNewPreviews(prev  => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async () => {
    setError("");
    if (!form.name || !form.price || form.stock === "") {
      setError("Por favor completa nombre, precio y stock."); return;
    }
    if (form.name.trim().length < 3)   { setError("El nombre debe tener al menos 3 caracteres."); return; }
    if (form.name.length > 120)        { setError("El nombre no puede superar 120 caracteres."); return; }
    if (form.description.length > 1000){ setError("La descripción no puede superar 1000 caracteres."); return; }
    const price = Number(form.price);
    const stock = Number(form.stock);
    if (!price || price <= 0 || price > 99_999_999) { setError("El precio debe ser un valor positivo válido."); return; }
    if (!Number.isInteger(stock) || stock < 0 || stock > 9999) { setError("El stock debe ser un número entero entre 0 y 9999."); return; }
    if (form.badgeType === "descuento" && form.oldPrice && Number(form.oldPrice) <= price) {
      setError("El precio original debe ser mayor al precio con descuento."); return;
    }
    if (form.badgeType === "custom" && form.badge.length > 30) {
      setError("La etiqueta personalizada no puede superar 30 caracteres."); return;
    }

    setLoading(true);
    try {
      // Subir nuevas imágenes
      const uploadedUrls = [];
      for (const file of newImages) {
        uploadedUrls.push(await subirFotoProducto(user.id, file));
      }

      // Determinar badge
      let badge = null;
      if (form.badgeType === "nuevo") badge = "Nuevo";
      if (form.badgeType === "descuento" && form.oldPrice) {
        const pct = Math.round((1 - price / Number(form.oldPrice)) * 100);
        badge = `− ${pct}%`;
      }
      if (form.badgeType === "custom" && form.badge) badge = form.badge;

      const { error: dbError } = await supabase
        .from("products")
        .update({
          name:        form.name,
          description: form.description,
          specifications: form.specifications || null,
          price,
          old_price:   form.badgeType === "descuento" && form.oldPrice ? Number(form.oldPrice) : null,
          stock,
          category:    form.category,
          badge,
          images:      [...existingImgs, ...uploadedUrls],
        })
        .eq("id", product.id);

      if (dbError) throw dbError;
      setSuccess(true);
      onSaved?.();
      setTimeout(() => onClose(), 1800);
    } catch (err) {
      setError("Error al guardar: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    width: "100%", padding: "10px 14px",
    border: "1.5px solid #E0D8CC", borderRadius: "10px",
    fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px",
    color: "#1A1A1A", background: "#fff", outline: "none",
    transition: "border 0.15s",
  };
  const labelStyle = {
    fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px",
    fontWeight: 700, color: "#6B6560", letterSpacing: "0.5px",
    textTransform: "uppercase", marginBottom: "6px", display: "block",
  };

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 1000,
      background: "rgba(0,0,0,0.5)",
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: "16px",
    }}>
      <div style={{
        background: "#fff", borderRadius: "20px",
        width: "100%", maxWidth: "560px",
        maxHeight: "90vh", overflowY: "auto",
        padding: "32px",
        boxShadow: "0 24px 60px rgba(0,0,0,0.18)",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "28px" }}>
          <div>
            <h2 style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "22px", fontWeight: 800, color: "#1A1A1A" }}>
              Editar Producto
            </h2>
            <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#9B948E", marginTop: "4px" }}>
              Modifica los campos que desees actualizar
            </p>
          </div>
          <button onClick={onClose} style={{ background: "#F5F0EA", border: "none", borderRadius: "50%", width: "36px", height: "36px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <X size={16} />
          </button>
        </div>

        {success ? (
          <div style={{ textAlign: "center", padding: "40px 0" }}>
            <div style={{ fontSize: "48px", marginBottom: "16px" }}>✅</div>
            <h3 style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "20px", fontWeight: 700, color: "#1A1A1A" }}>
              ¡Producto actualizado!
            </h3>
            <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", color: "#9B948E", marginTop: "8px" }}>
              Los cambios ya son visibles en la tienda.
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>

            {/* Nombre */}
            <div>
              <label style={labelStyle}>Nombre del producto *</label>
              <input name="name" value={form.name} onChange={handleChange}
                style={inputStyle} placeholder="Ej: Lámpara de madera natural" />
            </div>

            {/* Descripción */}
            <div>
              <label style={labelStyle}>Descripción</label>
              <textarea name="description" value={form.description} onChange={handleChange}
                rows={3} placeholder="Describe el producto..."
                style={{ ...inputStyle, resize: "vertical", minHeight: "80px" }} />
            </div>

            {/* Especificaciones */}
            <div>
              <label style={labelStyle}>Especificaciones</label>
              <textarea name="specifications" value={form.specifications} onChange={handleChange}
                rows={4} placeholder="Material: plástico&#10;Dimensiones: 30x20x10 cm&#10;Peso: 500g"
                maxLength={1000}
                style={{ ...inputStyle, resize: "vertical", minHeight: "80px" }} />
            </div>

            {/* Precio y precio original */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label style={labelStyle}>Precio (COP) *</label>
                <input name="price" type="number" value={form.price} onChange={handleChange}
                  style={inputStyle} placeholder="89000" min="1" />
              </div>
              <div>
                <label style={labelStyle}>Precio original</label>
                <input name="oldPrice" type="number" value={form.oldPrice} onChange={handleChange}
                  style={inputStyle} placeholder="120000" min="1" />
              </div>
            </div>

            {/* Stock */}
            <div>
              <label style={labelStyle}>Stock *</label>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <button
                  onClick={() => setForm(f => ({ ...f, stock: String(Math.max(0, Number(f.stock) - 1)) }))}
                  style={{ width: "38px", height: "38px", borderRadius: "10px", border: "1.5px solid #E0D8CC", background: "#F5F0EA", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
                ><Minus size={14} /></button>
                <input name="stock" type="number" value={form.stock} onChange={handleChange}
                  style={{ ...inputStyle, textAlign: "center" }} min="0" max="9999" />
                <button
                  onClick={() => setForm(f => ({ ...f, stock: String(Math.min(9999, Number(f.stock) + 1)) }))}
                  style={{ width: "38px", height: "38px", borderRadius: "10px", border: "1.5px solid #E0D8CC", background: "#F5F0EA", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
                ><Plus size={14} /></button>
              </div>
            </div>

            {/* Categoría */}
            <div>
              <label style={labelStyle}>Categoría *</label>
              <select name="category" value={form.category} onChange={handleChange}
                style={{ ...inputStyle, cursor: "pointer" }}>
                <option value="hogar">Hogar</option>
                <option value="personal">Cuidado Personal</option>
                <option value="juguetes">Juguetes</option>
                <option value="herramientas">Herramientas</option>
                <option value="aseo">Aseo</option>
                <option value="accesorios">Accesorios</option>
                <option value="cocina">Cocina</option>
                <option value="moda">Moda y Ropa</option>
                <option value="tecnologia">Tecnología</option>
                <option value="salud">Salud y Bienestar</option>
                <option value="mascotas">Mascotas</option>
                <option value="adultos">Sex Shop (+18)</option>
              </select>
            </div>

            {/* Etiqueta */}
            <div>
              <label style={labelStyle}>Etiqueta</label>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {[
                  { value: "none",      label: "Sin etiqueta" },
                  { value: "nuevo",     label: "Nuevo" },
                  { value: "descuento", label: "Descuento" },
                  { value: "custom",    label: "Personalizada" },
                ].map(opt => (
                  <button key={opt.value}
                    onClick={() => setForm(f => ({ ...f, badgeType: opt.value }))}
                    style={{
                      padding: "7px 14px", borderRadius: "20px", cursor: "pointer",
                      fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 600,
                      border: `1.5px solid ${form.badgeType === opt.value ? CORAL : "#E0D8CC"}`,
                      background: form.badgeType === opt.value ? CORAL_LIGHT : "#fff",
                      color: form.badgeType === opt.value ? CORAL : "#6B6560",
                      transition: "all 0.15s",
                    }}
                  >{opt.label}</button>
                ))}
              </div>
              {form.badgeType === "custom" && (
                <input name="badge" value={form.badge} onChange={handleChange}
                  placeholder="Ej: Edición Limitada"
                  style={{ ...inputStyle, marginTop: "10px" }} />
              )}
            </div>

            {/* Fotos existentes */}
            {existingImgs.length > 0 && (
              <div>
                <label style={labelStyle}>Fotos actuales <span style={{ fontWeight: 400, color: "#9B948E", textTransform: "none", letterSpacing: 0 }}>— arrastra ← → para reordenar</span></label>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  {existingImgs.map((url, i) => (
                    <div key={url + i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "4px" }}>
                      <div style={{ position: "relative", width: "80px", height: "80px", borderRadius: "10px", overflow: "hidden", border: i === 0 ? `2px solid ${CORAL}` : "1.5px solid #E0D8CC" }}>
                        {i === 0 && <span style={{ position: "absolute", top: "3px", left: "3px", zIndex: 2, background: CORAL, color: "#fff", fontSize: "9px", fontWeight: 800, borderRadius: "6px", padding: "1px 5px" }}>PORTADA</span>}
                        <img {...foto(url, 80)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        <button
                          onClick={() => removeExisting(i)}
                          style={{ position: "absolute", top: "4px", right: "4px", background: "rgba(0,0,0,0.6)", border: "none", borderRadius: "50%", width: "22px", height: "22px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                        ><X size={11} color="#fff" /></button>
                      </div>
                      <div style={{ display: "flex", gap: "2px" }}>
                        <button onClick={() => moveExisting(i, -1)} disabled={i === 0} style={{ background: i === 0 ? "#F5F0EA" : "#EDE8E2", border: "none", borderRadius: "5px", width: "24px", height: "20px", cursor: i === 0 ? "default" : "pointer", fontSize: "10px", color: i === 0 ? "#C0B8B0" : "#4A4A4A" }}>←</button>
                        <button onClick={() => moveExisting(i, 1)}  disabled={i === existingImgs.length - 1} style={{ background: i === existingImgs.length - 1 ? "#F5F0EA" : "#EDE8E2", border: "none", borderRadius: "5px", width: "24px", height: "20px", cursor: i === existingImgs.length - 1 ? "default" : "pointer", fontSize: "10px", color: i === existingImgs.length - 1 ? "#C0B8B0" : "#4A4A4A" }}>→</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Agregar nuevas fotos */}
            {existingImgs.length < 5 && (
              <div>
                <label style={labelStyle}>Agregar fotos ({existingImgs.length + newPreviews.length}/5)</label>
                <label style={{
                  display: "flex", alignItems: "center", justifyContent: "center",
                  gap: "8px", padding: "14px", borderRadius: "12px",
                  border: "2px dashed #E0D8CC", cursor: "pointer",
                  fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px",
                  color: "#9B948E", transition: "border 0.15s",
                }}>
                  <Upload size={16} />
                  Subir fotos (JPG, PNG, WEBP, GIF — máx 15 MB c/u)
                  <input type="file" accept="image/*" multiple onChange={handleNewImages} style={{ display: "none" }} />
                </label>
                {newPreviews.length > 0 && (
                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "10px" }}>
                    {newPreviews.map((src, i) => (
                      <div key={i} style={{ position: "relative", width: "80px", height: "80px", borderRadius: "10px", overflow: "hidden", border: "1.5px solid #E0D8CC" }}>
                        <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        <button
                          onClick={() => removeNew(i)}
                          style={{
                            position: "absolute", top: "4px", right: "4px",
                            background: "rgba(0,0,0,0.6)", border: "none",
                            borderRadius: "50%", width: "22px", height: "22px",
                            cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                          }}
                        ><X size={11} color="#fff" /></button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {error && (
              <div style={{ background: "#FFF0EE", border: `1px solid ${CORAL}`, borderRadius: "10px", padding: "12px 16px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: CORAL }}>
                {error}
              </div>
            )}

            <button
              onClick={handleSubmit}
              disabled={loading}
              style={{
                background: loading ? "#ccc" : CORAL,
                color: "#fff", border: "none", borderRadius: "28px",
                padding: "14px", width: "100%",
                fontFamily: "var(--font-roboto), sans-serif", fontSize: "15px", fontWeight: 700,
                cursor: loading ? "not-allowed" : "pointer",
                transition: "opacity 0.15s",
                display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
              }}
            >
              {loading ? "Guardando..." : (
                <><Pencil size={16} /> Guardar cambios</>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── ANNOUNCEMENT BAR ────────────────────────────────────────────────────────
function AnnouncementBar() {
  const msgs = [
    "🎉 Envío gratis en compras mayores a $70.000",
    "✨ Nuevos productos cada semana",
    "🔥 Ofertas exclusivas por tiempo limitado",
    "🇨🇴 Hecho con amor desde Colombia",
    "🛡️ Compra 100% segura y garantizada",
    "🎁 Los mejores regalos están aquí",
  ];
  const all = [...msgs, ...msgs];
  return (
    <div style={{ background: "#111", overflow: "hidden", padding: "9px 0", userSelect: "none" }}>
      <div style={{ display: "flex", animation: "marquee 30s linear infinite", width: "max-content" }}>
        {all.map((msg, i) => (
          <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: "0" }}>
            <span style={{ color: "#fff", fontFamily: "var(--font-roboto), sans-serif", fontSize: "12.5px", fontWeight: 500, padding: "0 36px", whiteSpace: "nowrap" }}>
              {msg}
            </span>
            <span style={{ color: CORAL, fontSize: "16px", opacity: 0.6 }}>✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}

// ─── NAVBAR ───────────────────────────────────────────────────────────────────
function Navbar({ cartCount, cartBounce, menuOpen, setMenuOpen, activeCategory, setActiveCategory, user, isAdmin, onLogin, onLogout, onPublish, onUncategorized, onCouponManager, onOrders, onCartOpen, searchQuery, setSearchQuery, onOpenMobileSearch, products, onSelectProduct, esAdultos = false }) {
  const desktopInputRef = useRef(null);
  const mobileInputRef  = useRef(null);
  const menuSwipeX      = useRef(null);
  const [showNavAll, setShowNavAll]         = useState(false);
  const [scrolled, setScrolled]             = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const navDropRef     = useRef(null);
  const searchWrapRef  = useRef(null);

  const suggestions = searchQuery.trim().length >= 2 && products
    ? products.filter(p =>
        p.is_active !== false && (
          p.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.category?.toLowerCase().includes(searchQuery.toLowerCase())
        )
      ).slice(0, 5)
    : [];

  useEffect(() => {
    const handler = e => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target))
        setShowSuggestions(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const focusSearch = () => {
    desktopInputRef.current?.focus() || mobileInputRef.current?.focus();
  };

  useEffect(() => {
    const handler = e => { if (navDropRef.current && !navDropRef.current.contains(e.target)) setShowNavAll(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [menuOpen]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header style={{ borderBottom: scrolled ? "1px solid transparent" : "1px solid #EDE8E2", background: "#fff", boxShadow: scrolled ? "0 2px 24px rgba(0,0,0,0.09)" : "none", transition: "box-shadow 0.3s ease, border-color 0.3s ease" }} className="sticky top-0 z-50">
      <div className="px-4 md:px-8" style={{ maxWidth: "1600px", margin: "0 auto", boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "center", height: "64px", gap: "8px" }}>

          {/* Logo */}
          <div className="nav-logo-wrap flex items-center flex-shrink-0" style={{ height: "52px" }}>
            {/* 208x104: el DOBLE de los 52px a los que se dibuja, que es lo que
                necesita una pantalla retina. El archivo anterior era de
                1774x887 y pesaba 749 KB — el 40% del peso de la pagina en
                movil— para verse exactamente igual. Este pesa 7 KB. */}
            <img src="/header-logo@2x.png" alt="Tienda S&K" className="nav-logo" style={{ height: "52px", width: "auto" }} />
          </div>

          {/* Buscador móvil — abre overlay full-screen */}
          <button
            className="flex md:hidden"
            onClick={onOpenMobileSearch}
            style={{
              flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: "8px",
              background: "#F0F4FF", borderRadius: "24px", padding: "8px 14px",
              border: `1.5px solid ${searchQuery ? CORAL : "#E2E8F0"}`,
              cursor: "pointer", transition: "border-color 0.2s",
            }}
          >
            {/* Gris #6B6560 y no #9B948E: medido sobre el fondo #F0F4FF de esta
                caja, el claro daba 2.72:1 de contraste, muy por debajo del
                minimo legible de 4.5:1. Es el buscador, lo primero que toca
                alguien que ya sabe lo que quiere; tiene que leerse. */}
            <Search size={14} color={searchQuery ? CORAL : "#6B6560"} style={{ flexShrink: 0 }} />
            <span style={{ flex: 1, fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", color: searchQuery ? "#1A1A1A" : "#6B6560", textAlign: "left", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {searchQuery || "Buscar..."}
            </span>
            {searchQuery && (
              <span
                onClick={e => { e.stopPropagation(); setSearchQuery(""); }}
                style={{ display: "flex", cursor: "pointer", padding: "2px" }}
              >
                <X size={13} color="#9B948E" />
              </span>
            )}
          </button>

          {/* Desktop nav (categorías) */}
          <nav className="hidden md:flex items-center gap-1" style={{ flexShrink: 0 }}>
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className="nav-cat-btn"
                  style={{
                    display: "flex", alignItems: "center", gap: "5px",
                    fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px",
                    fontWeight: isActive ? 700 : 400,
                    color: isActive ? "#fff" : "#4A4A4A",
                    background: isActive ? CORAL : "transparent",
                    border: "none", borderRadius: "20px",
                    padding: "6px 12px", cursor: "pointer",
                    transition: "all 0.18s ease",
                  }}
                >
                  <Icon size={14} />
                  {cat.label}
                </button>
              );
            })}

            {/* Dropdown: Todas las categorías */}
            <div ref={navDropRef} style={{ position: "relative" }}>
              {(() => {
                const isExtraActive = EXTRA_CATEGORIES.some(c => c.id === activeCategory);
                return (
                  <>
                    <button
                      onClick={() => setShowNavAll(v => !v)}
                      className="nav-cat-btn"
                      style={{
                        display: "flex", alignItems: "center", gap: "5px",
                        fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px",
                        fontWeight: isExtraActive ? 700 : 500,
                        color: isExtraActive ? "#fff" : "#4A4A4A",
                        background: isExtraActive ? CORAL : "transparent",
                        border: "none", borderRadius: "20px",
                        padding: "6px 12px", cursor: "pointer",
                        transition: "all 0.18s ease",
                      }}
                    >
                      <LayoutGrid size={14} />
                      Todas
                      <ChevronDown size={12} style={{ transition: "transform 0.2s", transform: showNavAll ? "rotate(180deg)" : "rotate(0deg)" }} />
                    </button>

                    {showNavAll && (
                      <div style={{
                        position: "absolute", top: "calc(100% + 8px)", left: 0, zIndex: 300,
                        background: "#fff", borderRadius: "16px",
                        boxShadow: "0 8px 32px rgba(0,0,0,0.13)",
                        border: "1px solid #E8E4DF",
                        padding: "10px",
                        display: "grid", gridTemplateColumns: "1fr 1fr",
                        gap: "6px", minWidth: "270px",
                      }}>
                        {EXTRA_CATEGORIES.map(cat => {
                          const Icon = cat.icon;
                          const isActive = activeCategory === cat.id;
                          return (
                            <button
                              key={cat.id}
                              onClick={() => { setActiveCategory(cat.id); setShowNavAll(false); }}
                              style={{
                                display: "flex", alignItems: "center", gap: "8px",
                                padding: "10px 14px", borderRadius: "10px", border: "none",
                                background: isActive ? `linear-gradient(135deg, ${CORAL}, #ff6b52)` : "#F8FAFC",
                                color: isActive ? "#fff" : "#334155",
                                fontFamily: "var(--font-roboto), sans-serif",
                                fontSize: "13px", fontWeight: isActive ? 700 : 500,
                                cursor: "pointer", textAlign: "left", transition: "background 0.15s",
                              }}
                              onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = "#EEF2FF"; }}
                              onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = "#F8FAFC"; }}
                            >
                              <Icon size={15} />
                              {cat.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </nav>

          {/* Buscador siempre visible */}
          <div className="hidden md:flex" ref={searchWrapRef} style={{ flex: 1, padding: "0 8px", position: "relative" }}>
            <div
              className="nav-search"
              style={{
                display: "flex", alignItems: "center", gap: "10px",
                background: "#F0F4FF", borderRadius: showSuggestions && suggestions.length > 0 ? "14px 14px 0 0" : "28px", padding: "9px 18px",
                width: "100%", border: `1.5px solid ${searchQuery ? CORAL : "#E2E8F0"}`,
                borderBottom: showSuggestions && suggestions.length > 0 ? "1.5px solid transparent" : undefined,
                transition: "border-color 0.2s, box-shadow 0.2s",
              }}
            >
              <Search size={15} color={searchQuery ? CORAL : "#9B948E"} style={{ flexShrink: 0 }} />
              <input
                ref={desktopInputRef}
                id="main-search-input"
                type="text"
                value={searchQuery}
                onChange={e => { setSearchQuery(e.target.value); setShowSuggestions(true); }}
                onFocus={() => setShowSuggestions(true)}
                onKeyDown={e => {
                  if (e.key === "Escape") { setSearchQuery(""); setShowSuggestions(false); }
                }}
                placeholder="Buscar...  /"
                autoComplete="off"
                style={{
                  flex: 1, background: "none", border: "none", outline: "none",
                  fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", color: "#1A1A1A",
                }}
              />
              {searchQuery && (
                <button
                  onClick={() => { setSearchQuery(""); setShowSuggestions(false); }}
                  title="Borrar búsqueda"
                  style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex", alignItems: "center" }}
                >
                  <X size={14} color="#9B948E" />
                </button>
              )}
            </div>
            {/* Dropdown sugerencias */}
            {showSuggestions && suggestions.length > 0 && (
              <div style={{
                position: "absolute", top: "100%", left: "8px", right: "8px", zIndex: 400,
                background: "#fff", border: `1.5px solid ${CORAL}`, borderTop: "none",
                borderRadius: "0 0 16px 16px",
                boxShadow: "0 12px 32px rgba(0,0,0,0.12)",
                overflow: "hidden",
              }}>
                {suggestions.map((p, i) => (
                  <div
                    key={p.id}
                    onClick={() => { onSelectProduct(p); setShowSuggestions(false); }}
                    style={{
                      display: "flex", alignItems: "center", gap: "12px", padding: "10px 16px",
                      cursor: "pointer", borderTop: i > 0 ? "1px solid #F5F0EA" : "none",
                      transition: "background 0.15s",
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = "#F8F5F1"}
                    onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                  >
                    <div style={{ width: "44px", height: "44px", borderRadius: "10px", background: "#F5F0EA", flexShrink: 0, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {p.images?.length > 0
                        ? <img {...foto(p.images[0], 48)} alt={p.name} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "contain", padding: "4px", boxSizing: "border-box" }} />
                        : <span style={{ fontSize: "22px" }}>{p.emoji}</span>
                      }
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 600, color: "#1A1A1A", margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</p>
                      <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", color: CORAL, margin: 0, fontWeight: 700 }}>{fmt(p.price)}</p>
                    </div>
                    {p.badge && (
                      <span style={{ fontSize: "9px", fontWeight: 800, background: p.badge.startsWith("−") ? "#EF4444" : "#1A1A1A", color: "#fff", padding: "3px 8px", borderRadius: "8px", flexShrink: 0 }}>
                        {p.badge.startsWith("−") ? p.badge.replace("− ", "") : p.badge}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
            <button
              onClick={focusSearch}
              title="Buscar productos"
              className="hidden md:flex"
              style={{
                background: "none", border: "none", cursor: "pointer",
                color: "#6B6560", padding: "8px", borderRadius: "50%",
                transition: "all 0.18s ease", alignItems: "center",
              }}
            >
              <Search size={18} />
            </button>
            <button
              id="cart-icon-btn"
              onClick={onCartOpen}
              className={cartBounce ? "cart-bounce" : ""}
              style={{ position: "relative", background: "none", border: "none", cursor: "pointer", color: "#6B6560", padding: "8px" }}
            >
              <ShoppingBag size={18} />
              {cartCount > 0 && (
                <span className={cartBounce ? "badge-pop" : ""} style={{
                  position: "absolute", top: "0px", right: "0px",
                  background: CORAL, color: "#fff", borderRadius: "50%",
                  width: "18px", height: "18px", fontSize: "10px", fontWeight: 800,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  boxShadow: "0 2px 6px rgba(37,99,235,0.4)",
                }}>{cartCount}</span>
              )}
            </button>

            {user ? (
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {user.user_metadata?.avatar_url && (
                  <img
                    src={user.user_metadata.avatar_url}
                    alt="avatar"
                    style={{ width: "32px", height: "32px", borderRadius: "50%", border: `2px solid ${CORAL}` }}
                  />
                )}
                <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 600, color: "#1A1A1A" }}
                  className="hidden sm:inline"
                >
                  {user.user_metadata?.name?.split(" ")[0] ?? user.email}
                </span>
                {isAdmin && (
                  <>
                  <button
                    onClick={onUncategorized}
                    title="Productos sin categoría"
                    style={{
                      display: "flex", alignItems: "center", justifyContent: "center",
                      background: "#FFF3E0", color: "#E65100", border: "1.5px solid #FFCC80",
                      borderRadius: "50%", width: "34px", height: "34px",
                      cursor: "pointer", transition: "opacity 0.15s", flexShrink: 0,
                    }}
                    onMouseEnter={e => e.currentTarget.style.opacity = "0.8"}
                    onMouseLeave={e => e.currentTarget.style.opacity = "1"}
                  >
                    <LayoutGrid size={15} />
                  </button>
                  <button
                    onClick={onCouponManager}
                    title="Gestionar cupones"
                    style={{
                      display: "flex", alignItems: "center", justifyContent: "center",
                      background: "#F0FDF4", color: "#15803D", border: "1.5px solid #86EFAC",
                      borderRadius: "50%", width: "34px", height: "34px",
                      cursor: "pointer", transition: "opacity 0.15s", flexShrink: 0,
                    }}
                    onMouseEnter={e => e.currentTarget.style.opacity = "0.8"}
                    onMouseLeave={e => e.currentTarget.style.opacity = "1"}
                  >
                    <Tag size={15} />
                  </button>
                  <button
                    onClick={onOrders}
                    title="Historial de pedidos"
                    style={{
                      display: "flex", alignItems: "center", justifyContent: "center",
                      background: "#EFF6FF", color: "#1D4ED8", border: "1.5px solid #BFDBFE",
                      borderRadius: "50%", width: "34px", height: "34px",
                      cursor: "pointer", transition: "opacity 0.15s", flexShrink: 0,
                    }}
                    onMouseEnter={e => e.currentTarget.style.opacity = "0.8"}
                    onMouseLeave={e => e.currentTarget.style.opacity = "1"}
                  >
                    <Package size={15} />
                  </button>
                  <button
                    onClick={onPublish}
                    style={{
                      display: "flex", alignItems: "center", gap: "6px",
                      background: CORAL, color: "#fff", border: "none",
                      borderRadius: "24px", padding: "8px 14px",
                      fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 700,
                      cursor: "pointer", transition: "opacity 0.15s", flexShrink: 0,
                    }}
                    onMouseEnter={e => e.currentTarget.style.opacity = "0.88"}
                    onMouseLeave={e => e.currentTarget.style.opacity = "1"}
                  >
                    <PlusCircle size={14} />
                    Publicar
                  </button>
                  </>
                )}
                <button
                  onClick={onLogout}
                  title="Cerrar sesión"
                  style={{
                    background: "none", border: `1.5px solid ${CORAL}`,
                    borderRadius: "50%", width: "34px", height: "34px",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    cursor: "pointer", color: CORAL,
                  }}
                >
                  <LogOut size={15} />
                </button>
              </div>
            ) : (
              <button
                onClick={onLogin}
                className="login-btn-pill"
                style={{
                  display: "flex", alignItems: "center", gap: "7px",
                  background: CORAL, color: "#fff", border: "none",
                  borderRadius: "24px", padding: "9px 18px",
                  fontFamily: "var(--font-roboto), sans-serif", fontSize: "13.5px", fontWeight: 700,
                  cursor: "pointer", transition: "opacity 0.15s",
                }}
                onMouseEnter={e => e.currentTarget.style.opacity = "0.88"}
                onMouseLeave={e => e.currentTarget.style.opacity = "1"}
              >
                <LogIn size={15} />
                <span className="hidden sm:inline">Iniciar sesión</span>
              </button>
            )}

            <button
              className="md:hidden"
              style={{ background: "none", border: "none", cursor: "pointer", color: "#1A1A1A", padding: "8px" }}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div
            className="md:hidden"
            onTouchStart={e => { menuSwipeX.current = e.touches[0].clientX; }}
            onTouchEnd={e => {
              if (menuSwipeX.current === null) return;
              const dx = e.changedTouches[0].clientX - menuSwipeX.current;
              if (dx < -60) setMenuOpen(false);
              menuSwipeX.current = null;
            }}
            style={{
              position: "fixed", top: "64px", left: 0, right: 0, bottom: 0,
              zIndex: 49, background: "#FAFAFA",
              overflowY: "auto", WebkitOverflowScrolling: "touch",
              borderTop: "1px solid #EDE8E2",
              padding: "12px 16px 100px",
            }}
          >
            <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", fontWeight: 700, color: "#9B948E", letterSpacing: "1px", textTransform: "uppercase", padding: "8px 4px 10px" }}>
              Categorías
            </p>
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => { setActiveCategory(cat.id); setMenuOpen(false); }}
                  style={{
                    display: "flex", alignItems: "center", gap: "14px",
                    width: "100%", textAlign: "left",
                    padding: "10px 10px", marginBottom: "4px",
                    background: isActive ? CORAL_LIGHT : "#fff",
                    border: isActive ? `1.5px solid rgba(37,99,235,0.18)` : "1.5px solid transparent",
                    borderRadius: "14px",
                    fontFamily: "var(--font-roboto), sans-serif", fontSize: "15px",
                    fontWeight: isActive ? 700 : 500,
                    color: isActive ? CORAL : "#1A1A1A",
                    cursor: "pointer", boxShadow: isActive ? "none" : "0 1px 3px rgba(0,0,0,0.05)",
                    transition: "all 0.15s",
                  }}
                >
                  <div style={{
                    width: "40px", height: "40px", borderRadius: "11px", flexShrink: 0,
                    background: isActive ? CORAL : "#EEF2FF",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    transition: "background 0.15s",
                  }}>
                    <Icon size={19} color={isActive ? "#fff" : CORAL} />
                  </div>
                  {cat.label}
                </button>
              );
            })}

            <div style={{ borderTop: "1px solid #EDE8E2", margin: "14px 0 8px" }} />
            <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", fontWeight: 700, color: "#9B948E", letterSpacing: "1px", textTransform: "uppercase", padding: "0 4px 10px" }}>
              Más categorías
            </p>
            {EXTRA_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => { setActiveCategory(cat.id); setMenuOpen(false); }}
                  style={{
                    display: "flex", alignItems: "center", gap: "14px",
                    width: "100%", textAlign: "left",
                    padding: "10px 10px", marginBottom: "4px",
                    background: isActive ? CORAL_LIGHT : "#fff",
                    border: isActive ? `1.5px solid rgba(37,99,235,0.18)` : "1.5px solid transparent",
                    borderRadius: "14px",
                    fontFamily: "var(--font-roboto), sans-serif", fontSize: "15px",
                    fontWeight: isActive ? 700 : 500,
                    color: isActive ? CORAL : "#1A1A1A",
                    cursor: "pointer", boxShadow: isActive ? "none" : "0 1px 3px rgba(0,0,0,0.05)",
                    transition: "all 0.15s",
                  }}
                >
                  <div style={{
                    width: "40px", height: "40px", borderRadius: "11px", flexShrink: 0,
                    background: isActive ? CORAL : "#EEF2FF",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    transition: "background 0.15s",
                  }}>
                    <Icon size={19} color={isActive ? "#fff" : CORAL} />
                  </div>
                  {cat.label}
                </button>
              );
            })}

            {!esAdultos && (
              <>
                <div style={{ borderTop: "1px solid #EDE8E2", margin: "14px 0 8px" }} />
                <Link
                  href={ADULT_PATH}
                  onClick={() => setMenuOpen(false)}
                  style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px", borderRadius: "14px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", fontWeight: 500, color: "#6B6560", textDecoration: "none" }}
                >
                  <div style={{ width: "40px", height: "40px", borderRadius: "11px", flexShrink: 0, background: "#F1F5F9", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Lock size={17} color="#64748B" />
                  </div>
                  Sex Shop +18
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </header>
  );
}

// ─── HERO ─────────────────────────────────────────────────────────────────────
function Hero({ onShop, stats }) {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth <= 767);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  if (isMobile) {
    return (
      <section style={{
        background: "linear-gradient(145deg, #0F172A 0%, #1E3A8A 60%, #2563EB 100%)",
        // Margenes ajustados para que asome la primera fila de productos sin
        // hacer scroll. Medido: el hero ocupaba 730px de los 844 de un movil,
        // asi que el cliente veia la portada entera sin un solo producto.
        padding: "20px 20px 24px",
        position: "relative",
        overflow: "hidden",
      }}>
        <div style={{ position: "absolute", top: "-80px", right: "-60px", width: "280px", height: "280px", borderRadius: "50%", background: "rgba(37,99,235,0.22)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", bottom: "-70px", left: "-50px", width: "200px", height: "200px", borderRadius: "50%", background: "rgba(255,255,255,0.04)", pointerEvents: "none" }} />

        <div style={{ position: "relative", zIndex: 1 }}>
          {/* Badge */}
          <div style={{ display: "inline-flex", alignItems: "center", gap: "7px", background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.18)", borderRadius: "20px", padding: "5px 14px", marginBottom: "12px" }}>
            <span className="pulse-dot" style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#4ADE80", display: "inline-block" }} />
            <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 600, color: "rgba(255,255,255,0.88)" }}>
              🛵 Paga al recibir · A todo Colombia
            </span>
          </div>

          {/* Título grande */}
          <h1 style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "36px", fontWeight: 900, color: "#fff", letterSpacing: "-1.5px", lineHeight: 1.05, margin: "0 0 6px" }}>
            Date ese{" "}
            <span style={{ background: "linear-gradient(135deg, #93C5FD, #60A5FA)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
              gusto
            </span>
          </h1>
          <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "18px", fontWeight: 700, color: "rgba(255,255,255,0.75)", margin: "0 0 10px", letterSpacing: "-0.3px" }}>
            que mereces
          </p>
          {/* Roboto en vez de Poppins: Poppins se cargaba entera (una familia
              de Google Fonts mas en cada visita movil) para DOS textos de la
              portada. Roboto ya esta cargada y a este tamano no se distingue. */}
          <p style={{
            fontFamily: "var(--font-roboto), sans-serif",
            fontSize: "16px", fontWeight: 400,
            color: "rgba(255,255,255,0.65)", margin: "0 0 16px",
            letterSpacing: "0.2px", lineHeight: 1.5,
          }}>
            nosotros te lo llevamos
          </p>

          {/* CTA + stats */}
          <div style={{ display: "flex", alignItems: "center", gap: "20px", flexWrap: "wrap" }}>
            <button
              onClick={onShop}
              style={{
                display: "inline-flex", alignItems: "center", gap: "8px",
                background: "#fff", color: "#1E3A8A",
                border: "none", borderRadius: "28px", padding: "13px 28px",
                fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", fontWeight: 800,
                cursor: "pointer", boxShadow: "0 8px 28px rgba(0,0,0,0.3)",
                whiteSpace: "nowrap",
              }}
            >
              <Sparkles size={15} color="#2563EB" />
              Ver productos
            </button>
            {stats.products > 0 && (
              <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "20px", fontWeight: 900, color: "#fff", lineHeight: 1 }}>{stats.products}</div>
                  <div style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "10px", color: "rgba(255,255,255,0.55)", fontWeight: 500, marginTop: "2px" }}>productos</div>
                </div>
                <div style={{ width: "1px", height: "32px", background: "rgba(255,255,255,0.2)" }} />
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "20px", fontWeight: 900, color: "#fff", lineHeight: 1 }}>5.0 ★</div>
                  <div style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "10px", color: "rgba(255,255,255,0.55)", fontWeight: 500, marginTop: "2px" }}>calidad</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="hero-section" style={{
      background: "linear-gradient(135deg,#FAF7F4 0%,#fff5f3 100%)",
      borderBottom: "1px solid #EDE8E2",
      padding: "28px 24px",
      position: "relative",
      overflow: "hidden",
    }}>
      {/* Blob decorativo */}
      <div style={{ position: "absolute", top: "-60px", right: "-60px", width: "260px", height: "260px", borderRadius: "50%", background: "radial-gradient(circle,rgba(37,99,235,0.09) 0%,transparent 70%)", pointerEvents: "none" }} />

      <div className="hero-inner" style={{ width: "100%", maxWidth: "1600px", margin: "0 auto", padding: "0 32px", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "16px" }}>

        {/* Izquierda: badges + título */}
        <div className="hero-left" style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
          <div className="hero-badges" style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: "7px",
              background: CORAL_LIGHT, border: "1px solid rgba(37,99,235,0.22)",
              borderRadius: "20px", padding: "5px 14px",
            }}>
              <span className="pulse-dot" style={{ width: "7px", height: "7px", borderRadius: "50%", background: CORAL, display: "inline-block" }} />
              <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 600, color: CORAL }}>
                Nuevos productos cada semana
              </span>
            </div>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: "7px",
              background: "rgba(16,185,129,0.10)", border: "1px solid rgba(16,185,129,0.30)",
              borderRadius: "20px", padding: "5px 14px",
              boxShadow: "0 0 12px rgba(16,185,129,0.15)",
            }}>
              <span style={{ fontSize: "13px", lineHeight: 1 }}>🛵</span>
              <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 700, color: "#059669" }}>
                Paga cuando lo recibas · A todo Colombia
              </span>
            </div>
          </div>
          <h1 className="hero-title" style={{
            fontFamily: "var(--font-roboto), sans-serif",
            fontSize: "clamp(22px, 3vw, 28px)",
            fontWeight: 800, color: "#111",
            letterSpacing: "-0.5px", margin: "0 0 4px",
          }}>
            Date ese{" "}
            <span style={{
              background: `linear-gradient(135deg, ${CORAL}, #ff8c6b)`,
              WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}>
              gusto
            </span>
            {" "}que mereces
          </h1>
          {/* Igual que en el hero movil: Roboto en lugar de Poppins. El gris
              sube a #6B6560 porque #9B948E sobre este fondo crema da 2.7:1 de
              contraste, por debajo del minimo legible de 4.5:1. */}
          <p style={{
            fontFamily: "var(--font-roboto), sans-serif",
            fontSize: "clamp(13px, 1.4vw, 16px)", fontWeight: 400,
            color: "#6B6560", margin: 0, letterSpacing: "0.2px",
          }}>
            nosotros te lo llevamos
          </p>
        </div>

        {/* Derecha: stats + botón */}
        <div className="hero-right" style={{ display: "flex", alignItems: "center", gap: "20px", flexWrap: "wrap" }}>
          {stats.products > 0 && (
            <div className="hero-stats" style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "18px", fontWeight: 800, color: "#1A1A1A", lineHeight: 1 }}>{stats.products}</div>
                <div style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "10px", color: "#9B948E", fontWeight: 500, marginTop: "2px" }}>productos</div>
              </div>
              <div style={{ width: "1px", height: "32px", background: "#EDE8E2" }} />
              <div style={{ textAlign: "center" }}>
                <div style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "18px", fontWeight: 800, color: "#1A1A1A", lineHeight: 1 }}>5.0 ★</div>
                <div style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "10px", color: "#9B948E", fontWeight: 500, marginTop: "2px" }}>calidad</div>
              </div>
              <div style={{ width: "1px", height: "32px", background: "#EDE8E2" }} />
            </div>
          )}
          <button
            onClick={onShop}
            className="shimmer-cta hero-cta"
            style={{
              display: "inline-flex", alignItems: "center", gap: "8px",
              color: "#fff", border: "none", borderRadius: "28px",
              padding: "11px 28px",
              fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", fontWeight: 700,
              cursor: "pointer", boxShadow: "0 6px 20px rgba(37,99,235,0.38)",
              transition: "transform 0.18s ease, box-shadow 0.18s ease",
              whiteSpace: "nowrap",
            }}
            onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-2px) scale(1.02)"; e.currentTarget.style.boxShadow = "0 12px 28px rgba(37,99,235,0.52)"; }}
            onMouseLeave={e => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "0 6px 20px rgba(37,99,235,0.38)"; }}
          >
            <Sparkles size={15} />
            Ver productos
          </button>
        </div>
      </div>
    </section>
  );
}

// ─── ADMIN STATS BAR ─────────────────────────────────────────────────────────
function AdminStat({ label, value, color }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
      <span style={{ fontFamily: F_UI, fontSize: "12px", fontWeight: 800, color }}>{value}</span>
      <span style={{ fontFamily: F_UI, fontSize: "11px", color: "#94A3B8" }}>{label}</span>
    </div>
  );
}

function AdminStatsBar({ dbProducts, onOrders }) {
  const active    = dbProducts.filter(p => p.is_active !== false).length;
  const inactive  = dbProducts.filter(p => p.is_active === false).length;
  const noStock   = dbProducts.filter(p => p.is_active !== false && (p.stock === 0 || p.stock == null)).length;
  const lowStock  = dbProducts.filter(p => p.is_active !== false && p.stock != null && p.stock >= 1 && p.stock <= 5).length;
  const noCat     = dbProducts.filter(p => !p.category || !REAL_CATS.find(c => c.id === p.category)).length;

  return (
    <div style={{
      background: "#0F172A", borderBottom: "1px solid #1E293B",
      padding: "7px 16px", display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap",
    }}>
      <span style={{ fontFamily: F_UI, fontSize: "10px", fontWeight: 800, color: CORAL, letterSpacing: "1px", textTransform: "uppercase", marginRight: "8px" }}>ADMIN</span>
      <AdminStat label="activos"      value={active}   color="#4ADE80" />
      <span style={{ color: "#334155" }}>·</span>
      <AdminStat label="inactivos"    value={inactive} color={inactive > 0 ? "#FB923C" : "#4ADE80"} />
      <span style={{ color: "#334155" }}>·</span>
      <AdminStat label="sin stock"    value={noStock}  color={noStock  > 0 ? "#F87171" : "#4ADE80"} />
      <span style={{ color: "#334155" }}>·</span>
      <AdminStat label="stock bajo"   value={lowStock} color={lowStock > 0 ? "#FBBF24" : "#4ADE80"} />
      <span style={{ color: "#334155" }}>·</span>
      <AdminStat label="sin categoría" value={noCat}   color={noCat    > 0 ? "#FBBF24" : "#4ADE80"} />
      {onOrders && (
        <button onClick={onOrders} style={{ marginLeft: "auto", fontFamily: F_UI, fontSize: "11px", fontWeight: 700, color: CORAL, background: "rgba(37,99,235,0.12)", border: "none", borderRadius: "12px", padding: "3px 10px", cursor: "pointer" }}>
          📋 Pedidos
        </button>
      )}
    </div>
  );
}

// ─── COUPON MANAGER (solo admin) ─────────────────────────────────────────────
function CouponManager({ coupons, onClose, onChanged }) {
  const [newCode, setNewCode]   = useState("");
  const [newPct, setNewPct]     = useState("10");
  const [adding, setAdding]     = useState(false);
  const [error, setError]       = useState("");

  const handleAdd = async () => {
    const code = newCode.trim().toUpperCase();
    if (!code) { setError("Escribe un código"); return; }
    const pct = parseInt(newPct, 10);
    if (!pct || pct < 1 || pct > 100) { setError("Descuento entre 1 y 100"); return; }
    setAdding(true);
    const { error: err } = await supabase.from("coupons").insert({ code, discount_pct: pct, is_active: true });
    setAdding(false);
    if (err) { setError(err.message.includes("unique") ? "Ese código ya existe" : err.message); return; }
    setNewCode(""); setNewPct("10"); setError("");
    onChanged();
  };

  const handleToggle = async (id, current) => {
    await supabase.from("coupons").update({ is_active: !current }).eq("id", id);
    onChanged();
  };

  const handleDelete = async (id) => {
    await supabase.from("coupons").delete().eq("id", id);
    onChanged();
  };

  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 800, background: "rgba(0,0,0,0.5)", backdropFilter: "blur(3px)" }} />
      <div style={{
        position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)",
        zIndex: 801, background: "#fff", borderRadius: "20px",
        width: "min(520px, 95vw)", maxHeight: "82vh",
        display: "flex", flexDirection: "column",
        boxShadow: "0 24px 64px rgba(0,0,0,0.22)",
      }}>
        {/* Header */}
        <div style={{ padding: "20px 24px", borderBottom: "1px solid #EDE8E2", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#F0FDF4", borderRadius: "20px 20px 0 0" }}>
          <div>
            <h2 style={{ fontFamily: F_DISPLAY, fontSize: "17px", fontWeight: 700, color: "#1A1A1A", display: "flex", alignItems: "center", gap: "8px" }}>
              <Tag size={17} color="#15803D" /> Gestión de cupones
            </h2>
            <p style={{ fontFamily: F_UI, fontSize: "13px", color: "#9B948E", marginTop: "3px" }}>{coupons.length} cupón{coupons.length !== 1 ? "es" : ""} registrado{coupons.length !== 1 ? "s" : ""}</p>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", padding: "6px", color: "#6B6560" }}><X size={20} /></button>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
          {/* Agregar cupón */}
          <div style={{ background: "#F8FAFC", borderRadius: "12px", padding: "14px", border: "1.5px solid #E2E8F0" }}>
            <p style={{ fontFamily: F_UI, fontSize: "12px", fontWeight: 700, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "10px" }}>Nuevo cupón</p>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <input
                value={newCode}
                onChange={e => setNewCode(e.target.value.toUpperCase())}
                placeholder="CODIGO"
                maxLength={20}
                style={{ flex: 2, minWidth: "100px", padding: "9px 12px", borderRadius: "8px", border: "1.5px solid #E0D8CC", fontFamily: F_UI, fontSize: "13px", fontWeight: 700, background: "#fff", color: "#1A1A1A", outline: "none" }}
              />
              <div style={{ display: "flex", alignItems: "center", gap: "4px", flex: 1, minWidth: "80px" }}>
                <input
                  value={newPct}
                  onChange={e => setNewPct(e.target.value)}
                  type="number" min="1" max="100"
                  style={{ width: "60px", padding: "9px 8px", borderRadius: "8px", border: "1.5px solid #E0D8CC", fontFamily: F_UI, fontSize: "13px", background: "#fff", color: "#1A1A1A", outline: "none", textAlign: "center" }}
                />
                <span style={{ fontFamily: F_UI, fontSize: "13px", color: "#64748B" }}>%</span>
              </div>
              <button
                onClick={handleAdd}
                disabled={adding}
                style={{ padding: "9px 16px", background: "#15803D", color: "#fff", border: "none", borderRadius: "8px", fontFamily: F_UI, fontSize: "13px", fontWeight: 700, cursor: "pointer", opacity: adding ? 0.65 : 1 }}
              >
                {adding ? "..." : "+ Agregar"}
              </button>
            </div>
            {error && <p style={{ fontFamily: F_UI, fontSize: "12px", color: "#E53E3E", marginTop: "8px" }}>{error}</p>}
          </div>

          {/* Lista de cupones */}
          {coupons.length === 0 ? (
            <p style={{ textAlign: "center", fontFamily: F_UI, fontSize: "14px", color: "#9B948E", padding: "24px" }}>No hay cupones aún.</p>
          ) : coupons.map(c => (
            <div key={c.id} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 14px", border: `1.5px solid ${c.is_active ? "#E2E8F0" : "#FEE2E2"}`, borderRadius: "10px", background: c.is_active ? "#fff" : "#FFF5F5" }}>
              <span style={{ fontFamily: F_UI, fontSize: "14px", fontWeight: 800, color: "#1A1A1A", flex: 1 }}>{c.code}</span>
              <span style={{ fontFamily: F_UI, fontSize: "13px", fontWeight: 700, color: CORAL }}>{c.discount_pct}%</span>
              <span style={{
                fontFamily: F_UI, fontSize: "11px", fontWeight: 700, padding: "3px 9px", borderRadius: "12px",
                background: c.is_active ? "#DCFCE7" : "#FEE2E2",
                color: c.is_active ? "#15803D" : "#DC2626",
              }}>{c.is_active ? "Activo" : "Inactivo"}</span>
              <button
                onClick={() => handleToggle(c.id, c.is_active)}
                title={c.is_active ? "Desactivar" : "Activar"}
                style={{ background: "none", border: "1.5px solid #E0D8CC", borderRadius: "8px", padding: "5px 10px", cursor: "pointer", fontFamily: F_UI, fontSize: "12px", color: "#6B6560" }}
              >
                {c.is_active ? "⏸" : "▶"}
              </button>
              <button
                onClick={() => handleDelete(c.id)}
                title="Eliminar"
                style={{ background: "none", border: "none", cursor: "pointer", color: "#C0B8B0", padding: "4px" }}
                onMouseEnter={e => e.currentTarget.style.color = CORAL}
                onMouseLeave={e => e.currentTarget.style.color = "#C0B8B0"}
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

// ─── UNCATEGORIZED PANEL (solo admin) ────────────────────────────────────────
const REAL_CATS = [...ALL_CATEGORIES.filter(c => c.id !== "all" && c.id !== "favoritos"), ADULT_CAT];

function UncategorizedPanel({ onClose, onCategoryChanged }) {
  const [products, setProducts]     = useState([]);
  const [loading, setLoading]       = useState(true);
  const [assignments, setAssignments] = useState({});
  const [saving, setSaving]         = useState({});
  const [savedIds, setSavedIds]     = useState([]);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("products").select("*").order("created_at", { ascending: false });
      const uncategorized = (data ?? []).filter(p => !p.category || !REAL_CATS.find(c => c.id === p.category));
      setProducts(uncategorized);
      const init = {};
      uncategorized.forEach(p => { init[p.id] = REAL_CATS[0].id; });
      setAssignments(init);
      setLoading(false);
    })();
  }, []);

  const handleSave = async (productId) => {
    const newCat = assignments[productId];
    if (!newCat) return;
    setSaving(s => ({ ...s, [productId]: true }));
    const { error } = await supabase.from("products").update({ category: newCat }).eq("id", productId);
    setSaving(s => ({ ...s, [productId]: false }));
    if (!error) {
      setSavedIds(ids => [...ids, productId]);
      setTimeout(() => {
        setProducts(ps => ps.filter(p => p.id !== productId));
        onCategoryChanged();
      }, 800);
    }
  };

  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 800, background: "rgba(0,0,0,0.5)", backdropFilter: "blur(3px)" }} />
      <div style={{
        position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)",
        zIndex: 801, background: "#fff", borderRadius: "20px",
        width: "min(620px, 95vw)", maxHeight: "82vh",
        display: "flex", flexDirection: "column",
        boxShadow: "0 24px 64px rgba(0,0,0,0.22)",
      }}>
        {/* Header */}
        <div style={{ padding: "20px 24px", borderBottom: "1px solid #EDE8E2", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#FFF9F0", borderRadius: "20px 20px 0 0" }}>
          <div>
            <h2 style={{ fontFamily: F_DISPLAY, fontSize: "17px", fontWeight: 700, color: "#1A1A1A", display: "flex", alignItems: "center", gap: "8px" }}>
              <LayoutGrid size={18} color={CORAL} /> Productos sin categoría
            </h2>
            <p style={{ fontFamily: F_UI, fontSize: "13px", color: "#9B948E", marginTop: "3px" }}>
              {loading ? "Cargando..." : `${products.length} producto${products.length !== 1 ? "s" : ""} sin asignar`}
            </p>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", padding: "6px", color: "#6B6560", borderRadius: "8px" }}>
            <X size={20} />
          </button>
        </div>

        {/* Lista */}
        <div style={{ flex: 1, overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
          {loading ? (
            <p style={{ textAlign: "center", padding: "40px", fontFamily: F_UI, color: "#9B948E" }}>Cargando productos...</p>
          ) : products.length === 0 ? (
            <div style={{ textAlign: "center", padding: "48px 24px" }}>
              <div style={{ fontSize: "44px", marginBottom: "12px" }}>✅</div>
              <p style={{ fontFamily: F_UI, fontSize: "15px", fontWeight: 700, color: "#1A1A1A" }}>¡Todos los productos tienen categoría!</p>
              <p style={{ fontFamily: F_UI, fontSize: "13px", color: "#9B948E", marginTop: "6px" }}>No hay nada pendiente por organizar.</p>
            </div>
          ) : products.map(p => {
            const isSaved = savedIds.includes(p.id);
            const isSaving = saving[p.id];
            return (
              <div key={p.id} style={{
                display: "flex", alignItems: "center", gap: "12px",
                padding: "12px 14px", border: `1.5px solid ${isSaved ? "#BBF7D0" : "#EDE8E2"}`,
                borderRadius: "12px", background: isSaved ? "#F0FDF4" : "#FAFAFA",
                transition: "all 0.3s",
              }}>
                {/* Miniatura */}
                <div style={{ width: "52px", height: "52px", borderRadius: "10px", background: "#EEF2FF", overflow: "hidden", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {p.images?.[0]
                    ? <img {...foto(p.images[0], 64)} alt={p.name} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    : <span style={{ fontSize: "22px" }}>{p.emoji || "📦"}</span>
                  }
                </div>

                {/* Nombre */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontFamily: F_UI, fontSize: "14px", fontWeight: 600, color: "#1A1A1A", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</p>
                  <p style={{ fontFamily: F_UI, fontSize: "12px", color: isSaved ? "#16A34A" : "#E57373", marginTop: "2px" }}>
                    {isSaved ? "Categoría asignada ✓" : (p.category ? `Categoría desconocida: "${p.category}"` : "Sin categoría")}
                  </p>
                </div>

                {/* Select + botón */}
                {!isSaved && (
                  <>
                    <select
                      value={assignments[p.id] || REAL_CATS[0].id}
                      onChange={e => setAssignments(a => ({ ...a, [p.id]: e.target.value }))}
                      style={{ fontFamily: F_UI, fontSize: "13px", padding: "7px 10px", borderRadius: "8px", border: "1.5px solid #E0D8CC", background: "#fff", cursor: "pointer", flexShrink: 0, maxWidth: "160px" }}
                    >
                      {REAL_CATS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select>
                    <button
                      onClick={() => handleSave(p.id)}
                      disabled={isSaving}
                      style={{
                        background: CORAL, color: "#fff", border: "none",
                        borderRadius: "8px", padding: "8px 16px", cursor: "pointer",
                        fontFamily: F_UI, fontSize: "13px", fontWeight: 700, flexShrink: 0,
                        opacity: isSaving ? 0.65 : 1, transition: "opacity 0.15s",
                      }}
                    >
                      {isSaving ? "..." : "Asignar"}
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

// ─── COLORES POR CATEGORÍA ────────────────────────────────────────────────────
const CATEGORY_COLORS = {
  all:          ["#2563EB", "#1d4ed8"],
  hogar:        ["#D97706", "#B45309"],
  personal:     ["#7C3AED", "#6D28D9"],
  juguetes:     ["#DC2626", "#B91C1C"],
  favoritos:    ["#DB2777", "#BE185D"],
  herramientas: ["#475569", "#334155"],
  aseo:         ["#0891B2", "#0E7490"],
  accesorios:   ["#059669", "#047857"],
  cocina:       ["#EA580C", "#C2410C"],
  moda:         ["#9333EA", "#7E22CE"],
  tecnologia:   ["#0284C7", "#0369A1"],
  salud:        ["#16A34A", "#15803D"],
  mascotas:     ["#B45309", "#92400E"],
  ofertas:      ["#DC2626", "#B91C1C"],
  adultos:      ["#BE123C", "#881337"],
};

// ─── CATEGORY PILLS ───────────────────────────────────────────────────────────
function CategoryPills({ active, onChange, isAdmin, counts = {}, showSexShop = false }) {
  const [showAll, setShowAll] = useState(false);
  const dropRef  = useRef(null);
  const scrollRef = useRef(null);
  const isExtraActive = EXTRA_CATEGORIES.some(c => c.id === active);

  useEffect(() => {
    const handler = e => { if (dropRef.current && !dropRef.current.contains(e.target)) setShowAll(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Auto-centra el botón activo en móvil cuando cambia la categoría
  useEffect(() => {
    if (!scrollRef.current) return;
    const btn = scrollRef.current.querySelector("[data-active='true']");
    if (btn) btn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [active]);

  const pillStyle = (isActive) => ({
    display: "flex", alignItems: "center", gap: "7px",
    padding: "10px 22px", borderRadius: "24px",
    border: isActive ? "none" : "1.5px solid #E0D8CC",
    background: isActive ? `linear-gradient(135deg, ${CORAL}, #1d4ed8)` : "#fff",
    color: isActive ? "#fff" : "#6B6560",
    fontFamily: "var(--font-roboto), sans-serif",
    fontSize: "13.5px", fontWeight: isActive ? 700 : 400,
    cursor: "pointer",
    boxShadow: isActive ? "0 6px 20px rgba(37,99,235,0.35)" : "none",
  });

  return (
    <>
      {/* ── MÓVIL: carrusel horizontal con todas las categorías ── */}
      <div className="md:hidden" style={{ width: "100%", overflow: "hidden", margin: "0 -16px" }}>
        <div
          ref={scrollRef}
          className="cat-scroll"
          style={{
            display: "flex", gap: "10px",
            overflowX: "auto", padding: "6px 16px 14px",
            WebkitOverflowScrolling: "touch",
            scrollSnapType: "x mandatory",
          }}
        >
          {ALL_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isActive = active === cat.id;
            const [c1, c2] = CATEGORY_COLORS[cat.id] ?? [CORAL, "#1d4ed8"];
            return (
              <button
                key={cat.id}
                data-active={String(isActive)}
                onClick={() => onChange(cat.id)}
                style={{
                  display: "flex", flexDirection: "column", alignItems: "center", gap: "6px",
                  padding: "14px 18px", borderRadius: "18px", flexShrink: 0,
                  border: isActive ? "none" : "1.5px solid #E0D8CC",
                  background: isActive ? `linear-gradient(135deg, ${c1}, ${c2})` : "#fff",
                  color: isActive ? "#fff" : "#4A4A4A",
                  fontFamily: "var(--font-roboto), sans-serif",
                  fontSize: "11.5px", fontWeight: isActive ? 700 : 500,
                  cursor: "pointer", whiteSpace: "nowrap",
                  boxShadow: isActive ? `0 6px 20px ${c1}55` : "0 1px 4px rgba(0,0,0,0.07)",
                  transition: "all 0.18s ease",
                  minWidth: "68px",
                  scrollSnapAlign: "start",
                }}
              >
                <Icon size={22} strokeWidth={isActive ? 2.5 : 1.8} />
                {cat.label}
              </button>
            );
          })}
          {isAdmin && (() => {
            const isActive = active === "inactivos";
            return (
              <button
                data-active={String(isActive)}
                onClick={() => onChange("inactivos")}
                style={{
                  display: "flex", flexDirection: "column", alignItems: "center", gap: "6px",
                  padding: "14px 18px", borderRadius: "18px", flexShrink: 0,
                  border: isActive ? "none" : "1.5px solid #FED7AA",
                  background: isActive ? "linear-gradient(135deg, #EA580C, #C2410C)" : "#FFF7ED",
                  color: isActive ? "#fff" : "#C2410C",
                  fontFamily: "var(--font-roboto), sans-serif",
                  fontSize: "11.5px", fontWeight: isActive ? 700 : 500,
                  cursor: "pointer", whiteSpace: "nowrap",
                  boxShadow: isActive ? "0 6px 20px rgba(234,88,12,0.35)" : "0 1px 4px rgba(0,0,0,0.07)",
                  transition: "all 0.18s ease",
                  minWidth: "68px",
                  scrollSnapAlign: "start",
                }}
              >
                <EyeOff size={22} strokeWidth={isActive ? 2.5 : 1.8} />
                Inactivos
              </button>
            );
          })()}
          {/* Entrada discreta al Sex Shop: al final y sin color */}
          {showSexShop && (
            <Link
              href={ADULT_PATH}
              style={{
                display: "flex", flexDirection: "column", alignItems: "center", gap: "6px",
                padding: "14px 18px", borderRadius: "18px", flexShrink: 0,
                border: "1.5px dashed #E0D8CC", background: "#fff", color: "#9B948E",
                fontFamily: "var(--font-roboto), sans-serif", fontSize: "11.5px", fontWeight: 500,
                whiteSpace: "nowrap", minWidth: "68px", scrollSnapAlign: "start", textDecoration: "none",
              }}
            >
              <Lock size={22} strokeWidth={1.8} />
              Sex Shop +18
            </Link>
          )}
        </div>
      </div>

      {/* ── DESKTOP: pills + dropdown ── */}
      <div className="hidden md:flex items-center gap-3 flex-wrap" style={{ flexWrap: "wrap" }}>
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const isActive = active === cat.id;
          const n = counts[cat.id];
          return (
            <button key={cat.id} onClick={() => onChange(cat.id)} className="cat-pill" style={pillStyle(isActive)}>
              <Icon size={14} />
              {cat.label}
              {n != null && (
                <span style={{ fontSize: "10px", fontWeight: 700, background: isActive ? "rgba(255,255,255,0.22)" : "rgba(37,99,235,0.10)", color: isActive ? "#fff" : CORAL, borderRadius: "10px", padding: "1px 6px", marginLeft: "2px" }}>
                  {n}
                </span>
              )}
            </button>
          );
        })}

        <div ref={dropRef} style={{ position: "relative" }}>
          <button
            onClick={() => setShowAll(v => !v)}
            className="cat-pill"
            style={{ ...pillStyle(isExtraActive), fontWeight: isExtraActive ? 700 : 600 }}
          >
            <LayoutGrid size={14} />
            Todas las categorías
            <ChevronDown size={13} style={{ transition: "transform 0.2s", transform: showAll ? "rotate(180deg)" : "rotate(0deg)", marginLeft: "2px" }} />
          </button>

          {showAll && (
            <div style={{
              position: "absolute", top: "calc(100% + 8px)", left: 0, zIndex: 200,
              background: "#fff", borderRadius: "16px",
              boxShadow: "0 8px 32px rgba(0,0,0,0.13)",
              border: "1px solid #E8E4DF", padding: "10px",
              display: "grid", gridTemplateColumns: "1fr 1fr",
              gap: "6px", minWidth: "270px",
            }}>
              {EXTRA_CATEGORIES.map(cat => {
                const Icon = cat.icon;
                const isActive = active === cat.id;
                const n = counts[cat.id];
                return (
                  <button
                    key={cat.id}
                    onClick={() => { onChange(cat.id); setShowAll(false); }}
                    style={{
                      display: "flex", alignItems: "center", gap: "8px",
                      padding: "10px 14px", borderRadius: "10px", border: "none",
                      background: isActive ? `linear-gradient(135deg, ${CORAL}, #1d4ed8)` : "#F8FAFC",
                      color: isActive ? "#fff" : "#334155",
                      fontFamily: "var(--font-roboto), sans-serif",
                      fontSize: "13px", fontWeight: isActive ? 700 : 500,
                      cursor: "pointer", textAlign: "left", transition: "background 0.15s",
                      justifyContent: "space-between",
                    }}
                    onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = "#EEF2FF"; }}
                    onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = "#F8FAFC"; }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Icon size={15} />
                      {cat.label}
                    </span>
                    {n != null && (
                      <span style={{ fontSize: "10px", fontWeight: 700, background: isActive ? "rgba(255,255,255,0.22)" : "#E8E4DF", color: isActive ? "#fff" : "#6B6560", borderRadius: "8px", padding: "1px 6px" }}>
                        {n}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {isAdmin && (
          <button
            onClick={() => onChange("inactivos")}
            className="cat-pill"
            style={{
              ...pillStyle(active === "inactivos"),
              background: active === "inactivos" ? "linear-gradient(135deg, #EA580C, #C2410C)" : "#FFF7ED",
              border: active === "inactivos" ? "none" : "1.5px solid #FED7AA",
              color: active === "inactivos" ? "#fff" : "#C2410C",
              boxShadow: active === "inactivos" ? "0 6px 20px rgba(234,88,12,0.35)" : "none",
            }}
          >
            <EyeOff size={14} />
            Inactivos
          </button>
        )}

        {showSexShop && (
          <Link
            href={ADULT_PATH}
            className="cat-pill"
            style={{ ...pillStyle(false), fontSize: "12.5px", color: "#9B948E", borderStyle: "dashed", textDecoration: "none" }}
          >
            <Lock size={13} />
            Sex Shop +18
          </Link>
        )}
      </div>
    </>
  );
}

// ─── EMPTY STATE ──────────────────────────────────────────────────────────────
function EmptyState({ category, searchQuery }) {
  const cat = [...ALL_CATEGORIES, ADULT_CAT].find(c => c.id === category);
  if (searchQuery?.trim()) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "80px 24px", textAlign: "center" }}>
        <div style={{ width: "80px", height: "80px", borderRadius: "50%", background: CORAL_LIGHT, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "20px", fontSize: "32px" }}>
          🔍
        </div>
        <h3 style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "22px", fontWeight: 700, color: "#1A1A1A", marginBottom: "8px" }}>
          Sin resultados para &ldquo;{searchQuery.trim()}&rdquo;
        </h3>
        <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", color: "#9B948E", maxWidth: "300px", lineHeight: 1.6 }}>
          Intenta con otra palabra clave. Por ejemplo: <strong>lámpara</strong>, <strong>zapatos</strong> o <strong>juguete</strong>.
        </p>
      </div>
    );
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "80px 24px", textAlign: "center" }}>
      <div style={{ width: "80px", height: "80px", borderRadius: "50%", background: CORAL_LIGHT, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "20px", fontSize: "32px" }}>
        📦
      </div>
      <h3 style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "22px", fontWeight: 700, color: "#1A1A1A", marginBottom: "8px" }}>
        Pronto habrá novedades
      </h3>
      <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", color: "#9B948E", maxWidth: "280px", lineHeight: 1.6 }}>
        Estamos preparando productos increíbles para <strong>{cat?.label}</strong>. ¡Vuelve pronto!
      </p>
    </div>
  );
}

// ─── ERROR AL CARGAR PRODUCTOS ────────────────────────────────────────────────
function ProductsLoadError({ onRetry }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "80px 24px", textAlign: "center" }}>
      <div style={{ width: "80px", height: "80px", borderRadius: "50%", background: CORAL_LIGHT, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "20px", fontSize: "32px" }}>
        📡
      </div>
      <h3 style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "22px", fontWeight: 700, color: "#1A1A1A", marginBottom: "8px" }}>
        No pudimos cargar los productos
      </h3>
      <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", color: "#9B948E", maxWidth: "300px", lineHeight: 1.6, marginBottom: "20px" }}>
        Revisa tu conexión e inténtalo de nuevo.
      </p>
      <button
        onClick={onRetry}
        style={{ background: CORAL, color: "#fff", border: "none", borderRadius: "24px", padding: "11px 26px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", fontWeight: 700, cursor: "pointer" }}
      >
        Reintentar
      </button>
    </div>
  );
}

// ─── RIPPLE HELPER ────────────────────────────────────────────────────────────
// Usar en onPointerDown (no onClick) — dispara al instante en táctil y mouse,
// PointerEvent siempre trae clientX/clientY correctos para ambos.
function createRipple(e) {
  const btn = e.currentTarget;
  const d   = Math.max(btn.offsetWidth, btn.offsetHeight);
  const r   = btn.getBoundingClientRect();
  const x   = e.clientX !== undefined ? e.clientX : r.left + btn.offsetWidth  / 2;
  const y   = e.clientY !== undefined ? e.clientY : r.top  + btn.offsetHeight / 2;
  const span = document.createElement("span");
  span.style.cssText = `position:absolute;width:${d}px;height:${d}px;left:${x - r.left - d / 2}px;top:${y - r.top - d / 2}px;border-radius:50%;background:rgba(255,255,255,0.38);animation:ripple 0.55s ease-out forwards;pointer-events:none;`;
  btn.appendChild(span);
  span.addEventListener("animationend", () => span.remove());
}

// ─── PRODUCT CARD SKELETON ────────────────────────────────────────────────────
function ProductCardSkeleton() {
  return (
    <div style={{ background: "#fff", borderRadius: "18px", overflow: "hidden", border: "1px solid #EDE8E2" }}>
      {/* Imagen */}
      <div className="skeleton" style={{ height: "210px" }} />

      {/* Contenido */}
      <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
        {/* Nombre */}
        <div className="skeleton" style={{ height: "14px", borderRadius: "7px", width: "70%" }} />
        <div className="skeleton" style={{ height: "13px", borderRadius: "7px", width: "48%" }} />

        {/* Precio + botón */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "2px" }}>
          <div className="skeleton" style={{ height: "20px", borderRadius: "7px", width: "38%" }} />
          <div className="skeleton" style={{ height: "34px", borderRadius: "20px", width: "90px" }} />
        </div>
      </div>
    </div>
  );
}

// ─── PRODUCT LIST ROW (vista lista desktop) ───────────────────────────────────
function ProductListRow({ product, onAddToCart, wishlisted, onWishlist, onSelect }) {
  const [added, setAdded] = useState(false);
  const [hovered, setHovered] = useState(false);

  const handleAdd = (e) => {
    e.stopPropagation();
    if (product.stock === 0) return;
    onAddToCart(product);
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  return (
    <div
      onClick={() => onSelect(product)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: "flex", gap: "20px", alignItems: "center",
        background: "#fff", borderRadius: "16px",
        border: hovered ? `1.5px solid ${CORAL}` : "1px solid #EDE8E2",
        padding: "16px", cursor: "pointer",
        transition: "border-color 0.2s ease, box-shadow 0.2s ease",
        boxShadow: hovered ? "0 8px 32px rgba(37,99,235,0.10)" : "0 1px 4px rgba(0,0,0,0.04)",
      }}
    >
      {/* Imagen */}
      <div style={{ width: "130px", height: "130px", flexShrink: 0, borderRadius: "12px", overflow: "hidden", background: "#F5F0EA", position: "relative" }}>
        {product.images?.length > 0 ? (
          <img {...foto(product.images[0], 130)} alt={product.name} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "contain", padding: "8px", boxSizing: "border-box", transition: "transform 0.3s ease", transform: hovered ? "scale(1.06)" : "scale(1)" }} />
        ) : (
          <span style={{ fontSize: "52px", display: "flex", alignItems: "center", justifyContent: "center", height: "100%" }}>{product.emoji}</span>
        )}
        {product.badge && (
          <span style={{ position: "absolute", top: "8px", left: "8px", background: product.badge.startsWith("−") ? "linear-gradient(135deg, #DC2626, #EF4444)" : "#1A1A1A", color: "#fff", fontSize: "9px", fontWeight: 800, padding: "3px 8px", borderRadius: "10px" }}>
            {product.badge.startsWith("−") ? `Descuento ${product.badge.replace("− ", "")}` : product.badge}
          </span>
        )}
      </div>

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <h3 style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "16px", fontWeight: 700, color: "#1A1A1A", margin: "0 0 6px", lineHeight: 1.3 }}>
          {product.name}
        </h3>
        {product.description && (
          <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#6B6560", margin: "0 0 10px", lineHeight: 1.55, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {product.description}
          </p>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "18px", fontWeight: 800, color: product.oldPrice ? CORAL : "#1A1A1A" }}>
            {fmt(product.price)}
          </span>
          {product.oldPrice && (
            <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#9B948E", textDecoration: "line-through" }}>{fmt(product.oldPrice)}</span>
          )}
          {product.stock === 0 && (
            <span style={{ fontSize: "11px", fontWeight: 700, color: "#9B948E", background: "#F5F5F5", padding: "3px 9px", borderRadius: "8px" }}>Agotado</span>
          )}
          {product.stock != null && product.stock >= 1 && product.stock <= 5 && (
            <span style={{ fontSize: "11px", fontWeight: 700, color: CORAL, background: "#FFF0EE", padding: "3px 9px", borderRadius: "8px" }}>¡Solo {product.stock} disponible{product.stock > 1 ? "s" : ""}!</span>
          )}
        </div>
      </div>

      {/* Acciones */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", flexShrink: 0 }} onClick={e => e.stopPropagation()}>
        <button
          onClick={handleAdd}
          disabled={product.stock === 0}
          style={{
            background: product.stock === 0 ? "#E0DAD3" : added ? "#2D7A4F" : CORAL,
            color: product.stock === 0 ? "#9B948E" : "#fff",
            border: "none", borderRadius: "20px", padding: "10px 20px",
            fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 700,
            cursor: product.stock === 0 ? "not-allowed" : "pointer",
            transition: "background 0.2s", whiteSpace: "nowrap", minWidth: "140px",
          }}
        >
          {added ? "✓ Añadido" : product.stock === 0 ? "Agotado" : "Agregar al carrito"}
        </button>
        <button
          onClick={e => { e.stopPropagation(); onWishlist(product.id); }}
          style={{ background: "none", border: `1.5px solid ${wishlisted ? CORAL : "#EDE8E2"}`, borderRadius: "20px", padding: "8px 16px", display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "13px", fontFamily: "var(--font-roboto), sans-serif", color: wishlisted ? CORAL : "#9B948E", transition: "all 0.18s", minWidth: "140px", justifyContent: "center" }}
        >
          <Heart size={13} fill={wishlisted ? CORAL : "none"} />
          {wishlisted ? "En favoritos" : "Favoritos"}
        </button>
      </div>
    </div>
  );
}

// ─── PRODUCT CARD ─────────────────────────────────────────────────────────────
function ProductCard({ product, onAddToCart, wishlisted, onWishlist, onSelect, user, onDelete, onEdit, onContextMenu, multiSelectMode, isSelected, onToggleSelect, onQuickSave }) {
  const [added, setAdded]             = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [longPressActive, setLongPressActive] = useState(false);
  const [heartFlash, setHeartFlash]   = useState(false);
  const [imgLoaded, setImgLoaded]     = useState(false);
  const [qeField, setQeField]         = useState(null); // 'price' | 'stock'
  const [qeValue, setQeValue]         = useState("");
  const isOwner = !!user && ADMIN_EMAILS.has(user.email);
  const longPressTimer = useRef(null);
  const lastTapRef = useRef(0);

  const handleQuickEditSave = async () => {
    const val = parseFloat(qeValue);
    if (isNaN(val) || val < 0) { setQeField(null); return; }
    await onQuickSave?.(product.id, { [qeField]: Math.round(val) });
    setQeField(null);
  };

  const handleAdd = (e) => {
    e.stopPropagation();
    onAddToCart(product, e.currentTarget.closest(".product-card"));
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  const handleLongPressStart = () => {
    longPressTimer.current = setTimeout(() => {
      if (navigator.vibrate) navigator.vibrate(60);
      setLongPressActive(true);
      const url  = `${window.location.origin}/producto/${product.id}`;
      const text = `¡Mira este producto! *${product.name}* — ${fmt(product.price)} 🛍️\n${url}`;
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
      setTimeout(() => setLongPressActive(false), 1000);
    }, 500);
  };
  const handleLongPressEnd = () => { clearTimeout(longPressTimer.current); };

  const handleCardTouchEnd = () => {
    handleLongPressEnd();
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      onWishlist(product.id);
      setHeartFlash(true);
      setTimeout(() => setHeartFlash(false), 600);
      if (navigator.vibrate) navigator.vibrate(30);
    }
    lastTapRef.current = now;
  };

  return (
    <div
      onClick={() => multiSelectMode ? onToggleSelect?.(product.id) : onSelect(product)}
      onTouchStart={handleLongPressStart}
      onTouchEnd={handleCardTouchEnd}
      onTouchMove={handleLongPressEnd}
      onContextMenu={(e) => { if (onContextMenu) { e.preventDefault(); onContextMenu(e, product); } }}
      className="product-card"
      style={{ background: "#fff", borderRadius: "18px", overflow: "hidden", border: longPressActive ? `2px solid ${CORAL}` : "1px solid #EDE8E2", transition: "border 0.15s", transform: longPressActive ? "scale(0.97)" : "scale(1)" }}
    >
      <div className="pc-img-wrap" style={{ background: product.images?.length > 0 ? "#F5F0EA" : (product.color || "#F5F0EA"), height: "210px", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", fontSize: "64px", overflow: "hidden" }}>
        {/*
          OJO: abajo, cuando la imagen ya cargo, el filtro se deja en
          `undefined`, NO en "none". React omite las propiedades undefined, y
          esa diferencia es justo lo que arregla el modo oscuro.

          El modo oscuro de la tienda invierte la pagina entera
          (`.dark { filter: invert(1) hue-rotate(180deg) }`) y despues vuelve a
          invertir imagenes y videos para devolverlos a su color. Un
          `filter: "none"` en linea le ganaba a esa regla de la hoja de estilos,
          asi que las fotos se quedaban invertidas: se veian lavadas y
          translucidas mientras el resto de la pagina si se oscurecia.

          Comprobado en produccion el 2026-09-12: con el estilo en linea el
          valor calculado era `none`; sin el, `invert(1) hue-rotate(180deg)`.
          El desenfoque de carga se conserva, que es para lo que estaba.
        */}
        {product.images?.length > 0 ? (
          <Image src={product.images[0]} alt={product.name} fill className="pc-img" style={{ objectFit: "contain", filter: imgLoaded ? undefined : "blur(8px)", transition: "filter 0.4s ease" }} sizes="(max-width: 480px) 50vw, (max-width: 768px) 33vw, 25vw" onLoad={() => setImgLoaded(true)} />
        ) : (
          <span style={{ filter: "drop-shadow(0 4px 12px rgba(0,0,0,0.12))", transition: "transform 0.5s ease" }}>{product.emoji}</span>
        )}
        {heartFlash && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", zIndex: 10, pointerEvents: "none" }}>
            <Heart size={72} fill={CORAL} color={CORAL} style={{ animation: "heartFlash 0.55s ease forwards", filter: "drop-shadow(0 0 12px rgba(37,99,235,0.5))" }} />
          </div>
        )}
        {/* Quick View overlay — desktop */}
        <div className="pc-overlay" onClick={e => e.stopPropagation()}>
          <button
            onPointerDown={createRipple}
            onClick={handleAdd}
            disabled={product.stock === 0}
            style={{
              background: product.stock === 0 ? "rgba(255,255,255,0.3)" : added ? "rgba(45,122,79,0.9)" : "rgba(255,255,255,0.92)",
              color: product.stock === 0 ? "rgba(255,255,255,0.5)" : added ? "#fff" : CORAL,
              border: "none", borderRadius: "20px", padding: "8px 16px",
              fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 700,
              cursor: product.stock === 0 ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", gap: "5px",
              backdropFilter: "blur(4px)", transition: "background 0.2s",
              position: "relative", overflow: "hidden",
            }}
          >
            <ShoppingBag size={12} />
            {added ? "✓ Añadido" : "Añadir"}
          </button>
          <button
            onClick={e => { e.stopPropagation(); onWishlist(product.id); }}
            style={{
              background: wishlisted ? "rgba(37,99,235,0.85)" : "rgba(255,255,255,0.18)",
              border: "none", borderRadius: "50%", width: "34px", height: "34px",
              display: "flex", alignItems: "center", justifyContent: "center",
              cursor: "pointer", backdropFilter: "blur(4px)", transition: "background 0.2s",
            }}
          >
            <Heart size={13} color="#fff" fill={wishlisted ? "#fff" : "none"} />
          </button>
        </div>
        {product.badge && (
          <span style={{
            position: "absolute", top: "12px", left: "12px",
            background: product.badge.startsWith("−") ? "linear-gradient(135deg, #DC2626, #EF4444)" : "#1A1A1A",
            color: "#fff", fontFamily: "var(--font-roboto), sans-serif",
            fontSize: "10px", fontWeight: 800, padding: "4px 10px", borderRadius: "12px",
            boxShadow: product.badge.startsWith("−") ? "0 2px 8px rgba(220,38,38,0.35)" : "none",
          }}>
            {product.badge.startsWith("−") ? `Descuento ${product.badge.replace("− ", "")}` : product.badge}
          </span>
        )}
        {isOwner && product.is_active === false && (
          <div style={{
            position: "absolute", inset: 0, background: "rgba(0,0,0,0.45)",
            display: "flex", alignItems: "center", justifyContent: "center", zIndex: 3,
          }}>
            <span style={{ background: "#E65100", color: "#fff", fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", fontWeight: 800, padding: "5px 12px", borderRadius: "20px", letterSpacing: "0.5px" }}>
              INACTIVO
            </span>
          </div>
        )}
        <button
          onClick={(e) => { e.stopPropagation(); onWishlist(product.id); }}
          className="pc-wishlist"
          style={{
            position: "absolute", top: "8px", right: "8px",
            background: "#fff", border: "none", borderRadius: "50%",
            width: "34px", height: "34px",
            display: "flex", alignItems: "center", justifyContent: "center",
            cursor: "pointer", boxShadow: "0 2px 8px rgba(0,0,0,0.10)",
            color: wishlisted ? CORAL : "#9B948E", transition: "color 0.15s",
          }}
        >
          <Heart size={15} fill={wishlisted ? CORAL : "none"} />
        </button>
        <div className="pc-zoom-icon">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={CORAL} strokeWidth="2.5" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
        </div>
        {multiSelectMode && isOwner && (
          <div style={{ position: "absolute", top: "8px", left: "8px", zIndex: 5, width: "26px", height: "26px", borderRadius: "8px", border: `2.5px solid ${isSelected ? CORAL : "#fff"}`, background: isSelected ? CORAL : "rgba(255,255,255,0.92)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 6px rgba(0,0,0,0.15)", transition: "all 0.15s" }}>
            {isSelected && <Check size={14} color="#fff" strokeWidth={3} />}
          </div>
        )}
      </div>

      <div className="pc-body" style={{ padding: "16px" }}>
        {product.rating != null && (
          <div className="flex items-center gap-1" style={{ marginBottom: "6px" }}>
            <Star size={12} fill="#F5A623" color="#F5A623" />
            <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", color: "#6B6560", fontWeight: 500 }}>
              {product.rating} ({product.reviews})
            </span>
          </div>
        )}
        <h3 style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "15px", fontWeight: 700, color: "#1A1A1A", marginBottom: product.stock != null ? "6px" : "10px", lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
          {product.name}
        </h3>

        {/* Indicador de stock */}
        {product.stock != null && product.stock === 0 && (
          <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", background: "#F5F5F5", borderRadius: "8px", padding: "3px 9px", marginBottom: "8px" }}>
            <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#9B948E", flexShrink: 0 }} />
            <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", fontWeight: 700, color: "#9B948E" }}>
              Agotado
            </span>
          </div>
        )}
        {product.stock != null && product.stock >= 1 && product.stock <= 5 && (
          <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", background: "#FFF0EE", borderRadius: "8px", padding: "3px 9px", marginBottom: "8px" }}>
            <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: CORAL, flexShrink: 0, animation: "pulse-dot 1.5s ease infinite" }} />
            <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", fontWeight: 700, color: CORAL }}>
              ¡Solo {product.stock} disponible{product.stock > 1 ? "s" : ""}!
            </span>
          </div>
        )}
        {product.stock != null && product.stock >= 6 && product.stock <= 15 && (
          <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", background: "#FFF8EC", borderRadius: "8px", padding: "3px 9px", marginBottom: "8px" }}>
            <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#F5A623", flexShrink: 0 }} />
            <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", fontWeight: 700, color: "#C47F00" }}>
              Pocas unidades
            </span>
          </div>
        )}

        <div className="pc-price-row">
          <div className="pc-prices">
            {isOwner && qeField === "price" ? (
              <input
                autoFocus
                type="number"
                value={qeValue}
                onChange={e => setQeValue(e.target.value)}
                onBlur={handleQuickEditSave}
                onKeyDown={e => { if (e.key === "Enter") handleQuickEditSave(); if (e.key === "Escape") setQeField(null); }}
                onClick={e => e.stopPropagation()}
                style={{ width: "90px", fontFamily: F_UI, fontSize: "14px", fontWeight: 800, color: CORAL, border: `1.5px solid ${CORAL}`, borderRadius: "8px", padding: "3px 6px", outline: "none" }}
              />
            ) : (
              <span
                className="pc-price"
                style={{ fontFamily: "var(--font-roboto), sans-serif", fontWeight: 800, color: product.oldPrice ? CORAL : "#1A1A1A", cursor: isOwner ? "text" : "default" }}
                onDoubleClick={isOwner ? (e) => { e.stopPropagation(); setQeField("price"); setQeValue(String(product.price)); } : undefined}
                title={isOwner ? "Doble clic para editar precio" : undefined}
              >
                {fmt(product.price)}
              </span>
            )}
            {product.oldPrice && (
              <span className="pc-old-price" style={{ fontFamily: "var(--font-roboto), sans-serif", color: "#9B948E", textDecoration: "line-through", marginLeft: "6px" }}>
                {fmt(product.oldPrice)}
              </span>
            )}
          </div>
          <button
            onPointerDown={createRipple}
            onClick={handleAdd}
            disabled={product.stock === 0}
            className="pc-add-btn"
            style={{
              background: product.stock === 0 ? "#E0DAD3" : added ? "#2D7A4F" : CORAL,
              color: product.stock === 0 ? "#9B948E" : "#fff",
              border: "none", borderRadius: "20px",
              fontFamily: "var(--font-roboto), sans-serif", fontWeight: 700,
              cursor: product.stock === 0 ? "not-allowed" : "pointer",
              transition: "background 0.25s ease", whiteSpace: "nowrap",
              position: "relative", overflow: "hidden",
            }}
          >
            {product.stock === 0 ? "Agotado" : added ? "✓ Añadido" : "+ Agregar"}
          </button>
        </div>

        {/* Panel de administrador — solo visible para el dueño */}
        {isOwner && (
          <div style={{ marginTop: "12px", paddingTop: "12px", borderTop: "1px dashed #EDE8E2", display: "flex", flexDirection: "column", gap: "6px" }}>
            {/* Botón editar */}
            <button
              onClick={(e) => { e.stopPropagation(); onEdit?.(product); }}
              style={{
                display: "flex", alignItems: "center", gap: "6px",
                background: "none", border: "1px solid #E0D8CC",
                borderRadius: "10px", padding: "6px 12px", cursor: "pointer",
                fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px",
                color: BLUE, transition: "all 0.15s", width: "100%",
                justifyContent: "center",
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = BLUE; e.currentTarget.style.background = "rgba(13,61,181,0.07)"; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = "#E0D8CC"; e.currentTarget.style.background = "none"; }}
            >
              <Pencil size={13} /> Editar producto
            </button>

            {/* Botón eliminar */}
            {!confirmDelete ? (
              <button
                onClick={(e) => { e.stopPropagation(); setConfirmDelete(true); }}
                style={{
                  display: "flex", alignItems: "center", gap: "6px",
                  background: "none", border: "1px solid #EDE8E2",
                  borderRadius: "10px", padding: "6px 12px", cursor: "pointer",
                  fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px",
                  color: "#9B948E", transition: "all 0.15s", width: "100%",
                  justifyContent: "center",
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = CORAL; e.currentTarget.style.color = CORAL; e.currentTarget.style.background = "#FFF0EE"; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = "#EDE8E2"; e.currentTarget.style.color = "#9B948E"; e.currentTarget.style.background = "none"; }}
              >
                <Trash2 size={13} /> Eliminar producto
              </button>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11.5px", color: CORAL, fontWeight: 600, textAlign: "center" }}>
                  ¿Eliminar permanentemente?
                </p>
                <div style={{ display: "flex", gap: "6px" }}>
                  <button
                    onClick={(e) => { e.stopPropagation(); setConfirmDelete(false); }}
                    style={{ flex: 1, padding: "6px", border: "1px solid #EDE8E2", borderRadius: "8px", background: "#fff", fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", cursor: "pointer", color: "#6B6560" }}
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); onDelete(product.id); }}
                    style={{ flex: 1, padding: "6px", border: "none", borderRadius: "8px", background: CORAL, fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 700, cursor: "pointer", color: "#fff" }}
                  >
                    Sí, eliminar
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── PROMO BANNER ─────────────────────────────────────────────────────────────
function Banner({ onOferta }) {
  return (
    <div className="promo-banner" style={{
      background: "#1A1A1A",
      borderRadius: "20px", padding: "14px 24px",
      display: "flex", alignItems: "center", justifyContent: "space-between",
      gap: "12px", flexWrap: "wrap", margin: "48px 0",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <span style={{ fontSize: "16px", lineHeight: 1 }}>🛵</span>
        <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 600, color: "#F5F0EA" }}>
          Entregas en{" "}
          <span style={{ color: "#34D399", fontWeight: 800 }}>todo Colombia</span>
          {" "}· Pagas al recibir tu pedido ✅
        </span>
      </div>
      <button
        onClick={onOferta}
        className="promo-banner-btn"
        style={{
          background: CORAL, color: "#fff", border: "none",
          borderRadius: "20px", padding: "7px 18px",
          fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 600,
          cursor: "pointer", display: "flex", alignItems: "center", gap: "6px",
          boxShadow: "0 3px 10px rgba(37,99,235,0.3)", transition: "opacity 0.15s",
          whiteSpace: "nowrap",
        }}
        onMouseEnter={e => e.currentTarget.style.opacity = "0.85"}
        onMouseLeave={e => e.currentTarget.style.opacity = "1"}
      >
        Aprovechar oferta <ArrowRight size={12} />
      </button>
    </div>
  );
}

// ─── SEX SHOP: CABECERA ───────────────────────────────────────────────────────
function SexShopHero() {
  return (
    <section style={{ background: "linear-gradient(135deg, #0F0F14 0%, #1F0A16 60%, #3B0A24 100%)", color: "#fff" }}>
      <div style={{ maxWidth: "1600px", margin: "0 auto", padding: "28px 24px", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
        <div>
          <p style={{ fontFamily: F_UI, fontSize: "11px", fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase", color: "#F9A8D4", margin: "0 0 6px", display: "flex", alignItems: "center", gap: "6px" }}>
            <Lock size={12} /> Solo mayores de 18
          </p>
          <h1 style={{ fontFamily: F_DISPLAY, fontSize: "32px", fontWeight: 800, margin: "0 0 8px" }}>Sex Shop</h1>
          <p style={{ fontFamily: F_UI, fontSize: "14px", color: "#E2E8F0", margin: 0, lineHeight: 1.6 }}>
            📦 Envío en empaque discreto · 🛵 Pagas al recibir
          </p>
        </div>
        <Link
          href="/"
          style={{ fontFamily: F_UI, fontSize: "13px", fontWeight: 600, color: "#fff", textDecoration: "none", border: "1.5px solid rgba(255,255,255,0.35)", borderRadius: "20px", padding: "8px 16px", whiteSpace: "nowrap" }}
        >
          ← Volver a la tienda
        </Link>
      </div>
    </section>
  );
}

// ─── FOOTER ───────────────────────────────────────────────────────────────────
// ─── CAROUSEL ────────────────────────────────────────────────────────────────
function CarouselCard({ product, onSelect, cardWidth }) {
  const imgs = product.images && product.images.length > 0 ? product.images : null;
  const cardHeight = cardWidth > 0 && cardWidth < 220 ? 200 : 300;
  return (
    <div style={{ flex: `0 0 ${cardWidth}px`, width: `${cardWidth}px`, padding: "0 8px", boxSizing: "border-box" }}>
      <div
        onClick={() => onSelect(product)}
        style={{
          borderRadius: "18px", overflow: "hidden",
          border: "1px solid #E2E8F0", cursor: "pointer",
          height: "100%", position: "relative",
          transition: "box-shadow 0.2s, transform 0.2s",
        }}
        onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-4px)"; e.currentTarget.style.boxShadow = "0 16px 40px rgba(37,99,235,0.15)"; }}
        onMouseLeave={e => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = ""; }}
      >
        <div style={{
          height: `${cardHeight}px`,
          background: imgs ? "#EFF6FF" : (product.color || "#EFF6FF"),
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: "80px", position: "relative", overflow: "hidden",
        }}>
          {imgs
            ? <img {...foto(imgs[0], cardWidth || 260)} alt={product.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} loading="lazy" decoding="async" />
            : <span>{product.emoji || "📦"}</span>
          }
          {product.badge && (
            <div style={{
              position: "absolute", top: "12px", left: "12px",
              background: product.badge.startsWith("−") ? "linear-gradient(135deg, #DC2626, #EF4444)" : "#1A1A1A",
              color: "#fff", borderRadius: "7px",
              padding: "4px 11px", fontSize: "11px", fontWeight: 800,
              fontFamily: F_UI, zIndex: 2,
              boxShadow: product.badge.startsWith("−") ? "0 2px 8px rgba(220,38,38,0.35)" : "none",
            }}>{product.badge.startsWith("−") ? `Descuento ${product.badge.replace("− ", "")}` : product.badge}</div>
          )}
          <div style={{
            position: "absolute", bottom: 0, left: 0, right: 0,
            background: "linear-gradient(to top, rgba(0,0,0,0.68) 0%, transparent 100%)",
            padding: "36px 14px 14px", zIndex: 2,
          }}>
            {/* Dos lineas en vez de una. Con `nowrap` los nombres largos se
                cortaban a media palabra sobre la foto ("RELOJ DELUXE HOM...",
                "Cortador De Verduras..."), y el cliente no llegaba a saber que
                producto era. La tarjeta de la cuadricula ya usaba dos lineas;
                esta del carrusel se habia quedado atras. */}
            <p style={{
              fontFamily: F_UI, fontSize: "14px", fontWeight: 700,
              color: "#fff", margin: 0, lineHeight: 1.25,
              display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical",
              overflow: "hidden",
              textShadow: "0 1px 4px rgba(0,0,0,0.4)",
            }}>{product.name}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProductCarousel({ products, onSelect }) {
  const [currentPage, setCurrentPage] = useState(1); // 1 = primera página real (0 es clon del final)
  const [itemsPerView, setItemsPerView] = useState(4);
  const [shuffled, setShuffled] = useState([]);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [cardWidth, setCardWidth] = useState(0);
  const [noTransition, setNoTransition] = useState(false);
  const outerRef = useRef(null);
  const dragStart = useRef(null);
  const hasDragged = useRef(false);

  useEffect(() => {
    if (products && products.length > 0)
      setShuffled([...products].sort(() => Math.random() - 0.5).slice(0, 10));
  }, [products.length]);

  useEffect(() => {
    const upd = () => {
      const ipv = window.innerWidth < 900 ? 2 : 4;
      setItemsPerView(ipv);
      if (outerRef.current) setCardWidth(outerRef.current.offsetWidth / ipv);
    };
    upd();
    window.addEventListener("resize", upd);
    return () => window.removeEventListener("resize", upd);
  }, []);

  useEffect(() => {
    if (outerRef.current && shuffled.length > 0) {
      const ipv = window.innerWidth < 900 ? 2 : 4;
      setItemsPerView(ipv);
      setCardWidth(outerRef.current.offsetWidth / ipv);
      setCurrentPage(1);
    }
  }, [shuffled.length, itemsPerView]);

  // Rellena hasta múltiplo exacto de itemsPerView para evitar espacios en blanco
  const paddedItems = shuffled.length > 0
    ? Array.from({ length: Math.ceil(shuffled.length / itemsPerView) * itemsPerView }, (_, i) => shuffled[i % shuffled.length])
    : [];

  // Array con clones: [última página] + [items reales] + [primera página]
  const loopItems = paddedItems.length > 0
    ? [...paddedItems.slice(-itemsPerView), ...paddedItems, ...paddedItems.slice(0, itemsPerView)]
    : [];

  const numRealPages = paddedItems.length > 0 ? paddedItems.length / itemsPerView : 0;

  // Snap silencioso al llegar a los clones (infinito sin salto visual)
  useEffect(() => {
    if (numRealPages === 0) return;
    if (currentPage === 0) {
      const t = setTimeout(() => {
        setNoTransition(true);
        setCurrentPage(numRealPages);
        requestAnimationFrame(() => requestAnimationFrame(() => setNoTransition(false)));
      }, 460);
      return () => clearTimeout(t);
    }
    if (currentPage === numRealPages + 1) {
      const t = setTimeout(() => {
        setNoTransition(true);
        setCurrentPage(1);
        requestAnimationFrame(() => requestAnimationFrame(() => setNoTransition(false)));
      }, 460);
      return () => clearTimeout(t);
    }
  }, [currentPage, numRealPages]);

  // Auto-avance
  useEffect(() => {
    if (numRealPages <= 1) return;
    const t = setInterval(() => setCurrentPage(p => p >= numRealPages ? numRealPages + 1 : p + 1), 20000);
    return () => clearInterval(t);
  }, [numRealPages]);

  if (shuffled.length === 0) return null;

  const prev = () => setCurrentPage(p => p <= 1 ? 0 : p - 1);
  const next = () => setCurrentPage(p => p >= numRealPages ? numRealPages + 1 : p + 1);
  const onDragStart = x => { dragStart.current = x; hasDragged.current = false; setIsDragging(true); setDragOffset(0); };
  const onDragMove  = x => { if (dragStart.current === null) return; const d = x - dragStart.current; if (Math.abs(d) > 8) hasDragged.current = true; setDragOffset(d); };
  const onDragEnd   = () => { if (dragStart.current !== null) { if (dragOffset < -50) next(); else if (dragOffset > 50) prev(); } dragStart.current = null; setIsDragging(false); setDragOffset(0); };

  const translateX = cardWidth > 0 ? -(currentPage * itemsPerView * cardWidth) + dragOffset : 0;
  const realPageIndex = ((currentPage - 1) % numRealPages + numRealPages) % numRealPages;

  return (
    <section style={{ background: "#fff", borderBottom: "1px solid #E2E8F0", padding: "14px 0 24px" }}>
      <div className="carousel-inner" style={{ maxWidth: "1600px", margin: "0 auto", boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "16px", marginBottom: "14px" }}>
          <button onClick={prev} className="carousel-nav-btn" style={{ width: "34px", height: "34px", borderRadius: "50%", border: `1.5px solid ${CORAL}`, background: "#fff", color: CORAL, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.15s", fontSize: "18px", fontWeight: 700, flexShrink: 0 }}>‹</button>
          <div style={{ textAlign: "center" }}>
            {/* 9px en mayusculas y muy espaciado ya cuesta de leer; con el gris
                claro daba 2.99:1 de contraste sobre blanco, por debajo del
                minimo de 4.5:1. Mismo gris que usa el resto de la ficha. */}
            <p style={{ fontFamily: F_UI, fontSize: "9px", color: "#6B6560", fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase", margin: "0 0 2px" }}>Selección especial</p>
            <h2 style={{ fontFamily: F_DISPLAY, fontSize: "16px", fontWeight: 600, color: "#1A1A1A", margin: 0, fontStyle: "italic" }}>Productos para ti ✨</h2>
          </div>
          <button onClick={next} className="carousel-nav-btn" style={{ width: "34px", height: "34px", borderRadius: "50%", border: "none", background: CORAL, color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.15s", fontSize: "18px", fontWeight: 700, flexShrink: 0 }}>›</button>
        </div>
        <div
          ref={outerRef}
          style={{ overflow: "hidden", cursor: isDragging ? "grabbing" : "grab", userSelect: "none", touchAction: "pan-x" }}
          onTouchStart={e => onDragStart(e.touches[0].clientX)}
          onTouchMove={e => onDragMove(e.touches[0].clientX)}
          onTouchEnd={onDragEnd}
          onMouseDown={e => { e.preventDefault(); onDragStart(e.clientX); }}
          onMouseMove={e => { if (isDragging) onDragMove(e.clientX); }}
          onMouseUp={onDragEnd}
          onMouseLeave={() => { if (isDragging) onDragEnd(); }}
        >
          <div style={{ display: "flex", transform: `translateX(${translateX}px)`, transition: (isDragging || noTransition) ? "none" : "transform 0.45s cubic-bezier(0.16,1,0.3,1)", visibility: cardWidth > 0 ? "visible" : "hidden" }}>
            {loopItems.map((p, i) => (
              <CarouselCard key={`${p.id}-${i}`} product={p} onSelect={prod => { if (!hasDragged.current) onSelect(prod); }} cardWidth={cardWidth} />
            ))}
          </div>
        </div>
        <div style={{ display: "flex", gap: "6px", justifyContent: "center", marginTop: "20px" }}>
          {Array.from({ length: numRealPages }).map((_, i) => (
            <button key={i} onClick={() => setCurrentPage(i + 1)} style={{ width: i === realPageIndex ? "22px" : "8px", height: "8px", borderRadius: "4px", background: i === realPageIndex ? CORAL : "#E2E8F0", border: "none", cursor: "pointer", transition: "all 0.3s ease", padding: 0 }} />
          ))}
        </div>
      </div>
    </section>
  );
}

function Footer({ children }) {
  return (
    <footer style={{ borderTop: "1px solid #E8E4DF", marginTop: "64px" }}>
      {children}
      <div style={{ padding: "36px 0 24px" }}>
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-2">
            <div style={{ background: CORAL, borderRadius: "50%", width: "28px", height: "28px", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Sparkles size={13} color="#fff" />
            </div>
            <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "15px", fontWeight: 700, color: "#1A1A1A" }}>
              Tienda <span style={{ color: CORAL }}>S&K</span>
            </span>
          </div>
          <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", color: "#9B948E" }}>
            © 2025 Tienda SYK · Hecho con cuidado en Colombia 🇨🇴
          </p>
          <div className="flex gap-4">
            <a href="/privacidad" className="footer-link" style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", color: "#9B948E", textDecoration: "none" }}>Privacidad</a>
            <a href="/terminos" className="footer-link" style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", color: "#9B948E", textDecoration: "none" }}>Términos</a>
            <a href="https://wa.me/573225306651" target="_blank" rel="noopener noreferrer" className="footer-link" style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", color: "#9B948E", textDecoration: "none" }}>Contacto</a>
          </div>
        </div>
      </div>
      </div>
    </footer>
  );
}

// ─── CART ITEM ────────────────────────────────────────────────────────────────
function CartItem({ item, onRemove, onUpdateQty }) {
  const fmtItem = n => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
  const [swipeX, setSwipeX]     = useState(0);
  const swipeStart              = useRef(null);
  const THRESHOLD               = 80;

  const onTouchStart = e => { swipeStart.current = e.touches[0].clientX; };
  const onTouchMove  = e => {
    if (swipeStart.current === null) return;
    const dx = e.touches[0].clientX - swipeStart.current;
    if (dx < 0) setSwipeX(Math.max(dx, -(THRESHOLD + 24)));
  };
  const onTouchEnd = () => {
    if (swipeX < -THRESHOLD) {
      if (navigator.vibrate) navigator.vibrate(30);
      onRemove(item.id);
    } else setSwipeX(0);
    swipeStart.current = null;
  };

  return (
    <div style={{ position: "relative", borderRadius: "14px", overflow: "hidden" }}>
      {/* Fondo rojo con icono de basura */}
      <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: THRESHOLD + 24, background: "#EF4444", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "14px" }}>
        <Trash2 size={20} color="#fff" />
      </div>
      <div
        className="cart-item"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        style={{ display: "flex", gap: "12px", padding: "12px", background: "#fff", borderRadius: "14px", border: "1px solid #EDE8E2", transform: `translateX(${swipeX}px)`, transition: swipeX === 0 ? "transform 0.25s ease" : "none", position: "relative", zIndex: 1 }}
      >
      {/* Imagen */}
      <div className="cart-item-img" style={{
        width: "72px", height: "72px", borderRadius: "10px", overflow: "hidden",
        flexShrink: 0, background: item.images?.length > 0 ? "#F5F0EA" : (item.color || "#F5F0EA"),
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: "28px",
      }}>
        {item.images?.length > 0
          ? <img {...foto(item.images[0], 80)} alt={item.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : <span>{item.emoji}</span>
        }
      </div>

      {/* Detalle */}
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        {/* Fila nombre + eliminar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "6px" }}>
          <div style={{ minWidth: 0 }}>
            <p className="cart-item-name" style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13.5px", fontWeight: 700, color: "#1A1A1A", lineHeight: 1.3, margin: 0, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
              {item.name}
            </p>
            <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11.5px", color: "#9B948E", margin: "2px 0 0" }}>
              {fmtItem(item.price)} c/u
            </p>
            {item.stock != null && item.stock > 0 && item.stock <= 3 && (
              <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "10.5px", fontWeight: 700, color: "#D97706", margin: "3px 0 0", display: "flex", alignItems: "center", gap: "3px" }}>
                ⚠️ Solo {item.stock} en stock
              </p>
            )}
            {item.stock === 0 && (
              <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "10.5px", fontWeight: 700, color: "#EF4444", margin: "3px 0 0" }}>
                ✕ Agotado
              </p>
            )}
          </div>
          <button
            onClick={() => onRemove(item.id)}
            title="Eliminar"
            style={{ background: "none", border: "none", cursor: "pointer", color: "#C0B8B0", padding: "4px", flexShrink: 0, transition: "color 0.15s" }}
            onMouseEnter={e => e.currentTarget.style.color = CORAL}
            onMouseLeave={e => e.currentTarget.style.color = "#C0B8B0"}
          >
            <Trash2 size={14} />
          </button>
        </div>

        {/* Fila cantidad + precio total */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "8px" }}>
          <div style={{ display: "flex", alignItems: "center", background: "#F5F0EA", borderRadius: "20px", overflow: "hidden" }}>
            <button
              onClick={() => onUpdateQty(item.id, item.quantity - 1)}
              style={{ width: "40px", height: "40px", background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#6B6560" }}
            >
              <Minus size={13} />
            </button>
            <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", fontWeight: 700, color: "#1A1A1A", minWidth: "22px", textAlign: "center" }}>
              {item.quantity}
            </span>
            <button
              onClick={() => onUpdateQty(item.id, item.quantity + 1)}
              disabled={item.stock != null && item.quantity >= item.stock}
              style={{ width: "40px", height: "40px", background: "none", border: "none", display: "flex", alignItems: "center", justifyContent: "center", color: "#6B6560", cursor: item.stock != null && item.quantity >= item.stock ? "not-allowed" : "pointer", opacity: item.stock != null && item.quantity >= item.stock ? 0.3 : 1 }}
            >
              <Plus size={13} />
            </button>
          </div>
          <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", fontWeight: 800, color: "#1A1A1A" }}>
            {fmtItem(item.price * item.quantity)}
          </span>
        </div>
      </div>
      </div>
    </div>
  );
}

// ─── CART DRAWER ──────────────────────────────────────────────────────────────
// Sanitizadores del formulario de entrega
const cleanName  = v => v.replace(/[^a-zA-ZáéíóúÁÉÍÓÚàèìòùÀÈÌÒÙäëïöüÄËÏÖÜñÑ\s\-'.]/g, "").slice(0, 80);
const cleanPhone = v => v.replace(/[^\d+\-\s()]/g, "").slice(0, 15);
const cleanEmail = v => v.replace(/[^\w.+\-@]/g, "").slice(0, 100);
const cleanCity  = v => v.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ\s\-'.]/g, "").slice(0, 60);
const cleanText  = (v, max) => v.replace(/[<>"';&`\\]/g, "").slice(0, max);
const isEmail    = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const isPhone    = v => /^[\d\s+\-()]{7,15}$/.test(v.trim());

function CartDrawer({ cart, onClose, onRemove, onUpdateQty, onClearCart, user, coupons, quickBuyProduct, onClearQuickBuy }) {
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError]     = useState("");
  const [couponInput, setCouponInput]         = useState("");
  const [couponError, setCouponError]         = useState("");
  const [appliedCoupon, setAppliedCoupon]     = useState(null); // { code, pct }
  const [showPaymentModal, setShowPaymentModal]   = useState(false);
  const [showDeliveryForm, setShowDeliveryForm]   = useState(false);
  const [metodoPago, setMetodoPago]               = useState("entrega"); // "entrega" | "online"
  const [deliveryStep, setDeliveryStep]           = useState(1);
  const [showOrderSuccess, setShowOrderSuccess]   = useState(false);
  const [confetti, setConfetti]                   = useState(false);
  const [headerH, setHeaderH] = useState(0);
  const cartSwipeStartX = useRef(null);

  useEffect(() => {
    const update = () => {
      if (window.innerWidth < 768) {
        setHeaderH(document.querySelector("header")?.offsetHeight ?? 0);
      } else {
        setHeaderH(0);
      }
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  useEffect(() => {
    if (!quickBuyProduct) return;
    // Los dos métodos piden primero los datos de entrega.
    setMetodoPago(quickBuyProduct.metodoPago === "online" && WOMPI_LISTO ? "online" : "entrega");
    setShowPaymentModal(true);
    setShowDeliveryForm(true);
  }, [quickBuyProduct]);

  // Cerrar el selector de pago: en compra directa no hay carrito al que volver.
  const cerrarSelectorPago = () => {
    setShowPaymentModal(false);
    setCheckoutError("");
    if (quickBuyProduct) { onClearQuickBuy?.(); onClose(); }
  };

  const DELIVERY_DEFAULT = { nombre: "", telefono: "", correo: "", notas: "", direccion: "", referencia: "", ciudad: "Medellín", departamento: "Antioquia", adicional: "" };
  const [deliveryForm, setDeliveryForm] = useState(() => {
    try {
      const saved = localStorage.getItem("sk_delivery");
      return saved ? { ...DELIVERY_DEFAULT, ...JSON.parse(saved) } : DELIVERY_DEFAULT;
    } catch { return DELIVERY_DEFAULT; }
  });
  const [deliveryErrors, setDeliveryErrors]       = useState({});

  useEffect(() => {
    try { localStorage.setItem("sk_delivery", JSON.stringify(deliveryForm)); } catch {}
  }, [deliveryForm]);

  // El cupón lo valida el servidor. Antes la tienda se descargaba la tabla
  // entera de cupones al navegador para comprobarlo, así que cualquiera podía
  // leer todos los códigos —incluidos los desactivados— mirando la pestaña de
  // red. Ahora solo se pregunta por el código que escribió el cliente.
  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;

    setCouponError("");

    try {
      const res = await fetch("/api/coupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();

      if (!data?.valid) {
        setCouponError(data?.error ?? "Cupón inválido o expirado.");
        return;
      }

      if (navigator.vibrate) navigator.vibrate(50);
      setAppliedCoupon({ code: data.code, pct: data.pct });
      setCouponInput("");
    } catch {
      setCouponError("No se pudo validar el cupón. Intenta de nuevo.");
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponError("");
  };

  const handleCheckout = async (entrega) => {
    setCheckoutError("");
    setCheckoutLoading(true);
    try {
      const items = quickBuyProduct
        ? [{ id: quickBuyProduct.id, quantity: 1 }]
        : cart.map(item => ({ id: item.id, quantity: item.quantity }));
      const lineas = quickBuyProduct ? [{ ...quickBuyProduct, quantity: 1 }] : cart;

      // La identidad ya no se manda en el cuerpo: va el token de sesión y el
      // servidor lo verifica. Antes cualquiera podía crear pedidos poniendo el
      // correo de otra persona.
      const { data: { session } } = await supabase.auth.getSession();

      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token
            ? { Authorization: `Bearer ${session.access_token}` }
            : {}),
        },
        body: JSON.stringify({
          cart: items,
          // El cupón viaja como código, nunca como porcentaje: el descuento lo
          // calcula el servidor tras comprobarlo. Así el total que cobra la
          // pasarela es de verdad el que ve el cliente.
          couponCode: appliedCoupon?.code ?? null,
          // Datos de entrega: se guardan con el pedido para poder despacharlo.
          delivery: entrega,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCheckoutError(data.error ?? "Error al crear el pago");
        return;
      }
      // La página de resultado lo usa para que el cliente nos mande el pedido
      // por WhatsApp al confirmarse el pago, y para vaciar el carrito.
      try {
        sessionStorage.setItem("sk_pedido_online", JSON.stringify({
          reference: data.reference,
          deCarrito: !quickBuyProduct,
          total: data.total,
          discount: data.discount,
          coupon: appliedCoupon?.code ?? null,
          adultos: lineas.some(esDeAdultos),
          items: lineas.map(l => ({ name: l.name, quantity: l.quantity, price: l.price })),
          delivery: entrega,
        }));
      } catch {}
      window.location.href = data.checkoutUrl;
    } catch {
      setCheckoutError("Error de conexión. Intenta de nuevo.");
    } finally {
      setCheckoutLoading(false);
    }
  };

  const subtotal   = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const discount   = appliedCoupon ? Math.round(subtotal * appliedCoupon.pct / 100) : 0;
  const total      = subtotal - discount;
  const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0);
  const fmtCOP     = n => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
  const FREE_SHIP  = 70000;
  const progress   = Math.min((total / FREE_SHIP) * 100, 100);

  const SEP = "━━━━━━━━━━━━━━━━━━";

  const buildWhatsAppUrl = () => {
    const lines = cart.map(item =>
      `  • ${item.quantity}x ${item.name} — ${fmtCOP(item.price * item.quantity)}`
    ).join("\n");
    let msg = `¡Hola! Quiero hacer un pedido en *Tienda S&K* 🛒\n\n`;
    msg += `${SEP}\n🛒 *PRODUCTOS*\n${SEP}\n${lines}\n`;
    if (appliedCoupon) {
      msg += `\n🏷 Cupón: *${appliedCoupon.code}* (-${appliedCoupon.pct}%)`;
      msg += `\n💸 Descuento: -${fmtCOP(discount)}\n`;
    }
    msg += `\n💰 *Total: ${fmtCOP(total)}*`;
    return `https://wa.me/573225306651?text=${encodeURIComponent(msg)}`;
  };

  const buildDeliveryWhatsAppUrl = () => {
    const items = quickBuyProduct ? [{ ...quickBuyProduct, quantity: 1 }] : cart;
    const baseTotal = quickBuyProduct ? quickBuyProduct.price : subtotal;
    const orderDiscount = appliedCoupon ? Math.round(baseTotal * appliedCoupon.pct / 100) : (quickBuyProduct ? 0 : discount);
    const orderTotal = baseTotal - orderDiscount;
    const lines = items.map(item =>
      `  • ${item.quantity}x ${item.name} — ${fmtCOP(item.price * item.quantity)}`
    ).join("\n");
    let msg = `¡Hola! Tengo un pedido en *Tienda S&K* 🛒\n\n`;
    msg += `${SEP}\n🛒 *PRODUCTOS*\n${SEP}\n${lines}\n`;
    if (appliedCoupon) {
      msg += `\n🏷 Cupón: *${appliedCoupon.code}* (-${appliedCoupon.pct}%)`;
      msg += `\n💸 Descuento: -${fmtCOP(orderDiscount)}\n`;
    }
    msg += `\n💰 *Total: ${fmtCOP(orderTotal)}*`;
    if (items.some(esDeAdultos)) msg += `\n📦 *Empaque discreto, por favor*`;
    msg += `\n✅ Pago: *Contra entrega*\n\n`;
    msg += `${SEP}\n📋 *DATOS DE ENTREGA*\n${SEP}\n\n`;
    msg += `👤 *Nombre:* ${deliveryForm.nombre}\n`;
    msg += `📱 *Teléfono:* ${deliveryForm.telefono}\n`;
    if (deliveryForm.correo)     msg += `📧 *Correo:* ${deliveryForm.correo}\n`;
    msg += `\n📍 *Dirección:* ${deliveryForm.direccion}\n`;
    if (deliveryForm.referencia) msg += `🏠 *Referencia:* ${deliveryForm.referencia}\n`;
    msg += `🌇 *Ciudad:* ${deliveryForm.ciudad}\n`;
    msg += `📌 *Departamento:* ${deliveryForm.departamento}\n`;
    if (deliveryForm.adicional)  msg += `💬 *Info adicional:* ${deliveryForm.adicional}\n`;
    if (deliveryForm.notas)      msg += `\n📝 *Notas del pedido:* ${deliveryForm.notas}\n`;
    return `https://wa.me/573225306651?text=${encodeURIComponent(msg)}`;
  };

  const validarEntrega = () => {
    const errors = {};
    if (!deliveryForm.nombre.trim() || deliveryForm.nombre.trim().length < 2)      errors.nombre    = "Ingresa el nombre completo (mínimo 2 caracteres)";
    if (!deliveryForm.telefono.trim() || !isPhone(deliveryForm.telefono))          errors.telefono  = "Número no válido (7 a 15 dígitos)";
    if (deliveryForm.correo && !isEmail(deliveryForm.correo))                      errors.correo    = "Correo electrónico no válido";
    if (!deliveryForm.direccion.trim() || deliveryForm.direccion.trim().length < 5) errors.direccion = "Ingresa una dirección válida (mínimo 5 caracteres)";
    if (!deliveryForm.ciudad.trim())                                                errors.ciudad    = "Ciudad requerida";
    if (!deliveryForm.departamento.trim())                                          errors.departamento = "Departamento requerido";
    setDeliveryErrors(errors);
    if (Object.keys(errors).length > 0) {
      // Los errores de contacto están en el paso 1 y los de dirección en el 2.
      setDeliveryStep(errors.nombre || errors.telefono || errors.correo ? 1 : 2);
      return false;
    }
    return true;
  };

  // Pago en línea: con los datos de entrega ya validados se va a Wompi.
  const handlePagarEnLinea = () => {
    if (!validarEntrega()) return;
    handleCheckout({ ...deliveryForm });
  };

  const handleDeliverySubmit = () => {
    if (!validarEntrega()) return;
    if (navigator.vibrate) navigator.vibrate([50, 30, 50]);
    window.open(buildDeliveryWhatsAppUrl(), "_blank");
    setShowDeliveryForm(false);
    setDeliveryStep(1);
    setShowOrderSuccess(true);
    setConfetti(true);
    setTimeout(() => setConfetti(false), 3200);
    try { localStorage.removeItem("sk_delivery"); } catch {}
    setDeliveryForm(DELIVERY_DEFAULT);
  };

  const handleStepNext = () => {
    if (deliveryStep === 1) {
      const errors = {};
      if (!deliveryForm.nombre.trim() || deliveryForm.nombre.trim().length < 2) errors.nombre = "Ingresa el nombre completo (mínimo 2 caracteres)";
      if (!deliveryForm.telefono.trim() || !isPhone(deliveryForm.telefono))      errors.telefono = "Número no válido (7 a 15 dígitos)";
      if (deliveryForm.correo && !isEmail(deliveryForm.correo))                  errors.correo = "Correo electrónico no válido";
      if (Object.keys(errors).length > 0) { setDeliveryErrors(errors); return; }
      setDeliveryErrors({});
      setDeliveryStep(2);
    } else if (deliveryStep === 2) {
      const errors = {};
      if (!deliveryForm.direccion.trim() || deliveryForm.direccion.trim().length < 5) errors.direccion = "Ingresa una dirección válida (mínimo 5 caracteres)";
      if (!deliveryForm.ciudad.trim())                                                errors.ciudad    = "Ciudad requerida";
      if (!deliveryForm.departamento.trim())                                          errors.departamento = "Departamento requerido";
      if (Object.keys(errors).length > 0) { setDeliveryErrors(errors); return; }
      setDeliveryErrors({});
      setDeliveryStep(3);
    }
  };

  return (
    <>
      {/* Fondo oscuro */}
      <div
        onClick={onClose}
        style={{ position: "fixed", top: headerH, left: 0, right: 0, bottom: 0, zIndex: 700, background: "rgba(0,0,0,0.45)", backdropFilter: "blur(3px)" }}
      />

      {/* Panel deslizante */}
      <div
        className="cart-drawer"
        onTouchStart={(e) => { cartSwipeStartX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (cartSwipeStartX.current === null) return;
          const dx = e.changedTouches[0].clientX - cartSwipeStartX.current;
          if (dx > 80) onClose();
          cartSwipeStartX.current = null;
        }}
        style={{
          position: "fixed", top: headerH, right: 0, bottom: 0, zIndex: 701,
          width: "100%", maxWidth: "420px",
          background: "#fff", display: "flex", flexDirection: "column",
          boxShadow: "-12px 0 50px rgba(0,0,0,0.18)",
        }}
      >
        {/* Handle de swipe — solo visible en móvil */}
        <div className="md:hidden" style={{ position: "absolute", left: 0, top: "50%", transform: "translateY(-50%)", display: "flex", alignItems: "center", paddingLeft: "6px", zIndex: 10, pointerEvents: "none" }}>
          <div style={{ width: "4px", height: "48px", borderRadius: "4px", background: "rgba(0,0,0,0.12)" }} />
        </div>

        {/* Header */}
        <div style={{ padding: "22px 24px", borderBottom: "1px solid #EDE8E2", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h2 style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "20px", fontWeight: 800, color: "#1A1A1A", margin: 0 }}>
              Tu carrito
            </h2>
            <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#9B948E", marginTop: "2px" }}>
              {totalItems} {totalItems === 1 ? "producto" : "productos"}
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: CORAL, color: "#fff", border: "none",
              borderRadius: "20px", padding: "7px 16px",
              fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 700,
              cursor: "pointer", display: "flex", alignItems: "center", gap: "6px",
              boxShadow: "0 3px 10px rgba(37,99,235,0.3)", transition: "opacity 0.15s",
            }}
            onMouseEnter={e => e.currentTarget.style.opacity = "0.85"}
            onMouseLeave={e => e.currentTarget.style.opacity = "1"}
          >
            <X size={13} /> Cerrar
          </button>
        </div>

        {/* Lista de productos */}
        <div style={{ flex: 1, overflowY: "auto", padding: "12px 14px", WebkitOverflowScrolling: "touch", overscrollBehavior: "contain", background: "#F8F5F2" }}>
          {cart.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "64px 24px", textAlign: "center" }}>
              <div style={{ width: "80px", height: "80px", borderRadius: "50%", background: CORAL_LIGHT, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "16px" }}>
                <ShoppingBag size={32} color={CORAL} />
              </div>
              <h3 style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "18px", fontWeight: 700, color: "#1A1A1A", marginBottom: "8px" }}>
                Tu carrito está vacío
              </h3>
              <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", color: "#9B948E", lineHeight: 1.6, maxWidth: "220px" }}>
                Agrega productos que te gusten y aparecerán aquí
              </p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {cart.map(item => (
                <CartItem key={item.id} item={item} onRemove={onRemove} onUpdateQty={onUpdateQty} />
              ))}
            </div>
          )}
        </div>

        {/* Footer con resumen */}
        {cart.length > 0 && (
          <div className="cart-footer" style={{ padding: "14px 18px", borderTop: "1px solid #EDE8E2", display: "flex", flexDirection: "column", gap: "10px" }}>

            {/* Barra de envío gratis */}
            <div className="cart-ship-bar">
              {total < FREE_SHIP ? (
                <p className="cart-ship-text" style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", color: "#6B6560", marginBottom: "4px" }}>
                  Agrega <strong style={{ color: CORAL }}>{fmtCOP(FREE_SHIP - total)}</strong> más para envío gratis 🚚
                </p>
              ) : (
                <p className="cart-ship-text" style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", color: "#2D7A4F", fontWeight: 600, marginBottom: "4px" }}>
                  ✓ ¡Envío gratis aplicado!
                </p>
              )}
              <div className="cart-ship-progress" style={{ height: "5px", background: "#EDE8E2", borderRadius: "3px" }}>
                <div style={{ height: "100%", width: `${progress}%`, background: total >= FREE_SHIP ? "#2D7A4F" : CORAL, borderRadius: "3px", transition: "width 0.4s ease" }} />
              </div>
            </div>

            {/* Campo de cupón */}
            <div className="cart-coupon-wrap" style={{ marginTop: 0 }}>
            {appliedCoupon ? (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "rgba(45,122,79,0.08)", border: "1.5px solid rgba(45,122,79,0.25)", borderRadius: "14px", padding: "10px 14px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <Check size={15} color="#2D7A4F" />
                  <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 700, color: "#2D7A4F" }}>
                    {appliedCoupon.code} — {appliedCoupon.pct}% aplicado
                  </span>
                </div>
                <button
                  onClick={handleRemoveCoupon}
                  style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", padding: "2px" }}
                >
                  <X size={14} color="#2D7A4F" />
                </button>
              </div>
            ) : (
              <div>
                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    className="cart-coupon-input"
                    type="text"
                    value={couponInput}
                    onChange={e => { setCouponInput(e.target.value); setCouponError(""); }}
                    onKeyDown={e => e.key === "Enter" && handleApplyCoupon()}
                    placeholder="Código de descuento"
                    style={{
                      flex: 1, padding: "10px 14px",
                      fontFamily: "var(--font-roboto), sans-serif", fontSize: "16px", color: "#1A1A1A",
                      background: "#F5F0EA", border: `1.5px solid ${couponError ? CORAL : "#EDE8E2"}`,
                      borderRadius: "12px", outline: "none",
                    }}
                  />
                  <button
                    className="cart-coupon-btn"
                    onClick={handleApplyCoupon}
                    style={{
                      padding: "10px 16px", borderRadius: "12px", border: "1.5px solid #1A1A1A",
                      background: "#1A1A1A", color: "#fff",
                      fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 700,
                      cursor: "pointer", whiteSpace: "nowrap",
                    }}
                  >
                    Aplicar
                  </button>
                </div>
                {couponError && (
                  <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", color: CORAL, marginTop: "6px" }}>
                    {couponError}
                  </p>
                )}
              </div>
            )}
            </div>

            {/* Desglose */}
            <div className="cart-breakdown" style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
              <div className="cart-price-row" style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#6B6560" }}>Subtotal</span>
                <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#1A1A1A", fontWeight: 600 }}>{fmtCOP(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="cart-price-row" style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#2D7A4F" }}>Descuento ({appliedCoupon.pct}%)</span>
                  <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#2D7A4F", fontWeight: 600 }}>− {fmtCOP(discount)}</span>
                </div>
              )}
              <div className="cart-price-row" style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#6B6560" }}>Envío</span>
                <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: total >= FREE_SHIP ? "#2D7A4F" : "#1A1A1A", fontWeight: 600 }}>
                  {total >= FREE_SHIP ? "Gratis 🚚" : "A calcular"}
                </span>
              </div>
              <div className="cart-total-row" style={{ display: "flex", justifyContent: "space-between", paddingTop: "8px", borderTop: "1px solid #EDE8E2", alignItems: "center" }}>
                <span className="cart-total-label" style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "15px", fontWeight: 700, color: "#1A1A1A" }}>Total</span>
                <span className="cart-total-price" style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "20px", fontWeight: 800, color: "#1A1A1A" }}>{fmtCOP(total)}</span>
              </div>
            </div>

            {/* Botón de pago */}
            <button
              onClick={() => setShowPaymentModal(true)}
              className="cart-checkout-btn"
              style={{
                width: "100%", padding: "14px",
                background: CORAL,
                color: "#fff", border: "none", borderRadius: "28px",
                fontFamily: "var(--font-roboto), sans-serif", fontSize: "15px", fontWeight: 700,
                cursor: "pointer", transition: "opacity 0.15s",
                display: "flex", alignItems: "center", justifyContent: "center", gap: "9px",
                boxShadow: "0 6px 20px rgba(37,99,235,0.35)",
              }}
              onMouseEnter={e => { e.currentTarget.style.opacity = "0.9"; }}
              onMouseLeave={e => e.currentTarget.style.opacity = "1"}
            >
              <ShoppingBag size={17} />
              Proceder al pago
            </button>

            {/* Botón seguir viendo */}
            <button
              onClick={onClose}
              className="cart-continue-btn"
              style={{
                width: "100%", padding: "10px",
                background: "none", border: `1.5px solid ${CORAL}`,
                color: CORAL, borderRadius: "28px",
                fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 600,
                cursor: "pointer", transition: "background 0.15s",
                display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
              }}
              onMouseEnter={e => { e.currentTarget.style.background = CORAL_LIGHT; }}
              onMouseLeave={e => { e.currentTarget.style.background = "none"; }}
            >
              ← Seguir viendo
            </button>

            {checkoutError && (
              <p style={{ textAlign: "center", fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", color: CORAL, marginTop: "-4px" }}>
                {checkoutError}
              </p>
            )}

            <p className="cart-security-text" style={{ textAlign: "center", fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", color: "#9B948E" }}>
              🔒 Pago 100% seguro y encriptado
            </p>
          </div>
        )}

        {/* Modal: opciones de pago */}
        {showPaymentModal && !showDeliveryForm && (
          <div style={{ position: "absolute", inset: 0, zIndex: 20, background: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}>
            <div style={{ background: "#fff", borderRadius: "24px", padding: "32px 24px 24px", maxWidth: "360px", width: "100%", textAlign: "center", boxShadow: "0 24px 60px rgba(0,0,0,0.2)", animation: "fadeInUp 0.25s ease" }}>
              <div style={{ fontSize: "44px", marginBottom: "12px" }}>🛒</div>
              <h3 style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "18px", fontWeight: 800, color: "#1A1A1A", margin: "0 0 6px" }}>¿Cómo quieres pagar?</h3>
              <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#9B948E", margin: "0 0 24px" }}>Elige tu método de pago preferido</p>
              {WOMPI_LISTO && (
                <button
                  onClick={() => { setMetodoPago("online"); setCheckoutError(""); setShowDeliveryForm(true); }}
                  style={{ width: "100%", padding: "15px 16px", marginBottom: "10px", background: CORAL, color: "#fff", border: "none", borderRadius: "14px", fontFamily: "var(--font-roboto), sans-serif", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "10px", boxShadow: "0 6px 18px rgba(37,99,235,0.28)" }}
                >
                  <span style={{ fontSize: "20px", lineHeight: 1 }}>💳</span>
                  <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", lineHeight: 1.25 }}>
                    <span style={{ fontSize: "15px", fontWeight: 800 }}>Pagar en línea</span>
                    <span style={{ fontSize: "11px", fontWeight: 500, opacity: 0.9 }}>Tarjeta · PSE · Nequi — pago seguro con Wompi</span>
                  </span>
                </button>
              )}
              {(
                <button
                  onClick={() => { setMetodoPago("entrega"); setShowDeliveryForm(true); }}
                  style={{ width: "100%", padding: "13px 16px", marginBottom: "16px", background: WOMPI_LISTO ? "#fff" : CORAL, color: WOMPI_LISTO ? "#1A1A1A" : "#fff", border: WOMPI_LISTO ? "1.5px solid #CBD5E1" : "none", borderRadius: "14px", fontFamily: "var(--font-roboto), sans-serif", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "10px" }}
                >
                  <span style={{ fontSize: "18px", lineHeight: 1 }}>🛵</span>
                  <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", lineHeight: 1.25 }}>
                    <span style={{ fontSize: "14.5px", fontWeight: 700 }}>Pagar contra entrega</span>
                    <span style={{ fontSize: "11px", fontWeight: 400, color: WOMPI_LISTO ? "#64748B" : "rgba(255,255,255,0.9)" }}>Pagas cuando llegue a tu puerta · Todo Colombia</span>
                  </span>
                </button>
              )}
              {checkoutError && (
                <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12.5px", color: "#DC2626", margin: "-4px 0 14px" }}>
                  {checkoutError}
                </p>
              )}
              <button onClick={cerrarSelectorPago} style={{ width: "100%", padding: "13px", background: "transparent", color: "#9B948E", border: "1.5px solid #E8E3DE", borderRadius: "28px", fontSize: "14px", fontWeight: 600, fontFamily: "var(--font-roboto), sans-serif", cursor: "pointer" }}>
                {quickBuyProduct ? "Cancelar" : "Volver al carrito"}
              </button>
            </div>
          </div>
        )}

        {/* Pantalla de éxito */}
        {confetti && (
          <div style={{ position: "absolute", inset: 0, zIndex: 25, pointerEvents: "none", overflow: "hidden" }}>
            {Array.from({ length: 48 }).map((_, i) => {
              const colors = ["#2563EB","#F59E0B","#EF4444","#16A34A","#7C3AED","#DB2777","#0891B2","#EA580C"];
              const col = colors[i % colors.length];
              const left = `${Math.random() * 100}%`;
              const delay = `${Math.random() * 0.8}s`;
              const dur = `${1.8 + Math.random() * 1.2}s`;
              const size = 6 + Math.floor(Math.random() * 8);
              const isRect = i % 3 !== 0;
              return (
                <div key={i} style={{ position: "absolute", top: "-20px", left, width: isRect ? size : size * 0.7, height: isRect ? size * 0.5 : size, borderRadius: isRect ? "2px" : "50%", background: col, animation: `confettiFall ${dur} ${delay} ease-in forwards` }} />
              );
            })}
          </div>
        )}

        {showOrderSuccess && (
          <div style={{ position: "absolute", inset: 0, zIndex: 20, background: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "32px 24px", textAlign: "center", animation: "fadeInUp 0.3s ease" }}>
            <div style={{ fontSize: "64px", marginBottom: "20px" }}>🎉</div>
            <h3 style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "20px", fontWeight: 800, color: "#1A1A1A", margin: "0 0 12px" }}>¡Pedido enviado!</h3>
            <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", color: "#64748B", lineHeight: 1.65, margin: "0 0 32px", maxWidth: "280px" }}>
              Tu compra continuará por <strong style={{ color: "#25D366" }}>WhatsApp</strong> con uno de nuestros asesores. ¡Estamos listos para atenderte!
            </p>
            <button
              onClick={() => { if (quickBuyProduct) { onClearQuickBuy?.(); } else { onClearCart(); } setShowOrderSuccess(false); setShowPaymentModal(false); setDeliveryForm({ nombre: "", telefono: "", correo: "", notas: "", direccion: "", referencia: "", ciudad: "Medellín", departamento: "Antioquia", adicional: "" }); onClose(); }}
              style={{ width: "100%", maxWidth: "280px", padding: "15px", background: CORAL, color: "#fff", border: "none", borderRadius: "28px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "15px", fontWeight: 700, cursor: "pointer", boxShadow: `0 6px 20px rgba(37,99,235,0.35)` }}
            >
              Seguir viendo productos
            </button>
          </div>
        )}

        {/* Modal: formulario de entrega */}
        {showPaymentModal && showDeliveryForm && (
          <div style={{ position: "absolute", inset: 0, zIndex: 20, background: "#fff", display: "flex", flexDirection: "column", colorScheme: "light" }}>
            {/* Header */}
            <div style={{ padding: "14px 20px 12px", borderBottom: "1px solid #F1F5F9", flexShrink: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
                <button
                  onClick={() => {
                    if (deliveryStep > 1) { setDeliveryStep(s => s - 1); setDeliveryErrors({}); }
                    else { setShowDeliveryForm(false); setDeliveryErrors({}); setDeliveryStep(1); if (quickBuyProduct) { setShowPaymentModal(false); onClearQuickBuy?.(); onClose(); } }
                  }}
                  style={{ background: "#F1F5F9", border: "none", borderRadius: "8px", padding: "6px 12px", cursor: "pointer", fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#475569", fontWeight: 600, flexShrink: 0 }}
                >
                  ← {deliveryStep > 1 ? "Anterior" : "Volver"}
                </button>
                <div>
                  <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "15px", fontWeight: 800, color: "#1A1A1A", margin: 0 }}>Datos de entrega</p>
                  <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", color: metodoPago === "online" ? CORAL : "#059669", margin: 0, fontWeight: 600 }}>{metodoPago === "online" ? "💳 Pago en línea" : "🛵 Pago contra entrega"}</p>
                </div>
              </div>
              {/* Step indicator */}
              <div style={{ display: "flex", alignItems: "center", gap: 0 }}>
                {[{ n: 1, label: "Contacto" }, { n: 2, label: "Dirección" }, { n: 3, label: "Confirmar" }].map(({ n, label }, i) => (
                  <div key={n} style={{ display: "flex", alignItems: "center", flex: i < 2 ? 1 : "none" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
                      <div style={{ width: "26px", height: "26px", borderRadius: "50%", background: deliveryStep >= n ? CORAL : "#E2E8F0", color: deliveryStep >= n ? "#fff" : "#94A3B8", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 800, transition: "background 0.25s" }}>
                        {deliveryStep > n ? "✓" : n}
                      </div>
                      <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "9px", fontWeight: 600, color: deliveryStep >= n ? CORAL : "#94A3B8", letterSpacing: "0.3px", whiteSpace: "nowrap" }}>{label}</span>
                    </div>
                    {i < 2 && <div style={{ flex: 1, height: "2px", background: deliveryStep > n ? CORAL : "#E2E8F0", margin: "0 4px 14px", transition: "background 0.25s" }} />}
                  </div>
                ))}
              </div>
            </div>

            <div className="delivery-form" style={{ flex: 1, overflowY: "auto", padding: "16px 20px", WebkitOverflowScrolling: "touch" }}>
              {/* ── PASO 1: Contacto ── */}
              {deliveryStep === 1 && <>
                <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "10px", fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.8px", margin: "0 0 14px" }}>¿Quién recibe el pedido?</p>

                <div style={{ marginBottom: "14px" }}>
                  <label style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "4px" }}>Nombre completo *</label>
                  <input value={deliveryForm.nombre} onChange={e => setDeliveryForm(f => ({ ...f, nombre: cleanName(e.target.value) }))} placeholder="Ej: Juan García" maxLength={80} autoComplete="name" inputMode="text" enterKeyHint="next" style={{ width: "100%", padding: "12px 14px", border: `1.5px solid ${deliveryErrors.nombre ? "#EF4444" : "#E2E8F0"}`, borderRadius: "12px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "16px", outline: "none", boxSizing: "border-box", background: "#FAFBFC", color: "#1A1A1A" }} />
                  {deliveryErrors.nombre && <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", color: "#EF4444", margin: "3px 0 0" }}>{deliveryErrors.nombre}</p>}
                </div>

                <div style={{ marginBottom: "14px" }}>
                  <label style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "4px" }}>Teléfono *</label>
                  <input value={deliveryForm.telefono} onChange={e => setDeliveryForm(f => ({ ...f, telefono: cleanPhone(e.target.value) }))} placeholder="Ej: 3001234567" type="tel" maxLength={15} autoComplete="tel" inputMode="tel" enterKeyHint="next" style={{ width: "100%", padding: "12px 14px", border: `1.5px solid ${deliveryErrors.telefono ? "#EF4444" : "#E2E8F0"}`, borderRadius: "12px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "16px", outline: "none", boxSizing: "border-box", background: "#FAFBFC", color: "#1A1A1A" }} />
                  {deliveryErrors.telefono && <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", color: "#EF4444", margin: "3px 0 0" }}>{deliveryErrors.telefono}</p>}
                </div>

                <div style={{ marginBottom: "8px" }}>
                  <label style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "4px" }}>Correo electrónico <span style={{ fontWeight: 400, color: "#94A3B8" }}>(opcional)</span></label>
                  <input value={deliveryForm.correo} onChange={e => setDeliveryForm(f => ({ ...f, correo: cleanEmail(e.target.value) }))} placeholder="Ej: correo@email.com" type="email" maxLength={100} autoComplete="email" inputMode="email" enterKeyHint="done" style={{ width: "100%", padding: "12px 14px", border: `1.5px solid ${deliveryErrors.correo ? "#EF4444" : "#E2E8F0"}`, borderRadius: "12px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "16px", outline: "none", boxSizing: "border-box", background: "#FAFBFC", color: "#1A1A1A" }} />
                  {deliveryErrors.correo && <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", color: "#EF4444", margin: "3px 0 0" }}>{deliveryErrors.correo}</p>}
                </div>
              </>}

              {/* ── PASO 2: Dirección ── */}
              {deliveryStep === 2 && <>
                <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "10px", fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.8px", margin: "0 0 14px" }}>¿A dónde enviamos?</p>

                <div style={{ marginBottom: "14px" }}>
                  <label style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "4px" }}>Dirección completa *</label>
                  <input value={deliveryForm.direccion} onChange={e => setDeliveryForm(f => ({ ...f, direccion: cleanText(e.target.value, 200) }))} placeholder="Ej: Calle 80 #45-32, Apto 201" maxLength={200} autoComplete="street-address" inputMode="text" enterKeyHint="next" style={{ width: "100%", padding: "12px 14px", border: `1.5px solid ${deliveryErrors.direccion ? "#EF4444" : "#E2E8F0"}`, borderRadius: "12px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "16px", outline: "none", boxSizing: "border-box", background: "#FAFBFC", color: "#1A1A1A" }} />
                  {deliveryErrors.direccion && <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", color: "#EF4444", margin: "3px 0 0" }}>{deliveryErrors.direccion}</p>}
                </div>

                <div style={{ marginBottom: "14px" }}>
                  <label style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "4px" }}>Punto de referencia <span style={{ fontWeight: 400, color: "#94A3B8" }}>(opcional)</span></label>
                  <input value={deliveryForm.referencia} onChange={e => setDeliveryForm(f => ({ ...f, referencia: cleanText(e.target.value, 150) }))} placeholder="Ej: Cerca al Éxito de la 80" maxLength={150} inputMode="text" enterKeyHint="next" style={{ width: "100%", padding: "12px 14px", border: "1.5px solid #E2E8F0", borderRadius: "12px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "16px", outline: "none", boxSizing: "border-box", background: "#FAFBFC", color: "#1A1A1A" }} />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
                  <div>
                    <label style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "4px" }}>Ciudad *</label>
                    <input value={deliveryForm.ciudad} onChange={e => setDeliveryForm(f => ({ ...f, ciudad: cleanCity(e.target.value) }))} maxLength={60} autoComplete="address-level2" inputMode="text" enterKeyHint="next" style={{ width: "100%", padding: "12px 14px", border: `1.5px solid ${deliveryErrors.ciudad ? "#EF4444" : "#E2E8F0"}`, borderRadius: "12px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "16px", outline: "none", boxSizing: "border-box", background: "#FAFBFC", color: "#1A1A1A" }} />
                    {deliveryErrors.ciudad && <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", color: "#EF4444", margin: "3px 0 0" }}>{deliveryErrors.ciudad}</p>}
                  </div>
                  <div>
                    <label style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "4px" }}>Departamento *</label>
                    <input value={deliveryForm.departamento} onChange={e => setDeliveryForm(f => ({ ...f, departamento: cleanCity(e.target.value) }))} maxLength={60} autoComplete="address-level1" inputMode="text" enterKeyHint="done" style={{ width: "100%", padding: "12px 14px", border: `1.5px solid ${deliveryErrors.departamento ? "#EF4444" : "#E2E8F0"}`, borderRadius: "12px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "16px", outline: "none", boxSizing: "border-box", background: "#FAFBFC", color: "#1A1A1A" }} />
                    {deliveryErrors.departamento && <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", color: "#EF4444", margin: "3px 0 0" }}>{deliveryErrors.departamento}</p>}
                  </div>
                </div>

                <div style={{ marginBottom: "8px" }}>
                  <label style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "4px" }}>Información adicional <span style={{ fontWeight: 400, color: "#94A3B8" }}>(opcional)</span></label>
                  <input value={deliveryForm.adicional} onChange={e => setDeliveryForm(f => ({ ...f, adicional: cleanText(e.target.value, 200) }))} placeholder="Ej: Llamar antes de llegar" maxLength={200} inputMode="text" enterKeyHint="done" style={{ width: "100%", padding: "12px 14px", border: "1.5px solid #E2E8F0", borderRadius: "12px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "16px", outline: "none", boxSizing: "border-box", background: "#FAFBFC", color: "#1A1A1A" }} />
                </div>
              </>}

              {/* ── PASO 3: Confirmar ── */}
              {deliveryStep === 3 && <>
                <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "10px", fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.8px", margin: "0 0 14px" }}>Resumen y notas</p>

                {/* Resumen datos */}
                <div style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: "14px", padding: "14px", marginBottom: "16px" }}>
                  <div style={{ display: "flex", alignItems: "flex-start", gap: "8px", marginBottom: "6px" }}>
                    <span style={{ fontSize: "14px" }}>👤</span>
                    <div>
                      <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 700, color: "#1A1A1A", margin: 0 }}>{deliveryForm.nombre}</p>
                      <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", color: "#475569", margin: 0 }}>{deliveryForm.telefono}{deliveryForm.correo ? ` · ${deliveryForm.correo}` : ""}</p>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
                    <span style={{ fontSize: "14px" }}>📍</span>
                    <div>
                      <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 700, color: "#1A1A1A", margin: 0 }}>{deliveryForm.ciudad}, {deliveryForm.departamento}</p>
                      <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", color: "#475569", margin: 0 }}>{deliveryForm.direccion}</p>
                      {deliveryForm.referencia && <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", color: "#94A3B8", margin: 0 }}>{deliveryForm.referencia}</p>}
                    </div>
                  </div>
                </div>

                <div style={{ marginBottom: "16px" }}>
                  <label style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", fontWeight: 600, color: "#475569", display: "block", marginBottom: "4px" }}>Instrucciones especiales <span style={{ fontWeight: 400, color: "#94A3B8" }}>(opcional)</span></label>
                  <textarea value={deliveryForm.notas} onChange={e => setDeliveryForm(f => ({ ...f, notas: cleanText(e.target.value, 500) }))} placeholder="Color preferido, empaque especial, etc." rows={3} maxLength={500} inputMode="text" style={{ width: "100%", padding: "12px 14px", border: "1.5px solid #E2E8F0", borderRadius: "12px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "16px", outline: "none", boxSizing: "border-box", background: "#FAFBFC", color: "#1A1A1A", resize: "none" }} />
                </div>

                {/* Cupón de descuento */}
                <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "10px", fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.8px", margin: "0 0 10px" }}>Cupón de descuento</p>
                {appliedCoupon ? (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "rgba(5,150,105,0.08)", border: "1.5px solid rgba(5,150,105,0.25)", borderRadius: "14px", padding: "10px 14px", marginBottom: "8px" }}>
                    <div>
                      <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 800, color: "#059669" }}>🏷 {appliedCoupon.code}</span>
                      <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", color: "#059669", marginLeft: "8px" }}>−{appliedCoupon.pct}% aplicado</span>
                    </div>
                    <button onClick={() => { setAppliedCoupon(null); setCouponInput(""); }} style={{ background: "none", border: "none", cursor: "pointer", color: "#9B948E", padding: "2px" }}>
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <div style={{ marginBottom: "8px" }}>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <input
                        type="text"
                        value={couponInput}
                        onChange={e => { setCouponInput(e.target.value.toUpperCase()); setCouponError(""); }}
                        onKeyDown={e => e.key === "Enter" && handleApplyCoupon()}
                        placeholder="CÓDIGO DE CUPÓN"
                        maxLength={30}
                        inputMode="text"
                        enterKeyHint="done"
                        style={{ flex: 1, padding: "10px 12px", border: `1.5px solid ${couponError ? "#EF4444" : "#E2E8F0"}`, borderRadius: "10px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", letterSpacing: "1px", outline: "none", background: "#FAFBFC", color: "#1A1A1A", textTransform: "uppercase", boxSizing: "border-box" }}
                      />
                      <button
                        onClick={handleApplyCoupon}
                        style={{ padding: "10px 16px", borderRadius: "10px", background: CORAL, color: "#fff", border: "none", fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}
                      >
                        Aplicar
                      </button>
                    </div>
                    {couponError && <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", color: "#EF4444", margin: "4px 0 0" }}>{couponError}</p>}
                  </div>
                )}
              </>}
            </div>

            <div style={{ padding: "14px 20px 18px", borderTop: "1px solid #F1F5F9", flexShrink: 0 }}>
              {deliveryStep < 3 ? (
                <button
                  onClick={handleStepNext}
                  style={{ width: "100%", padding: "15px", background: `linear-gradient(135deg,${CORAL},#3b82f6)`, color: "#fff", border: "none", borderRadius: "28px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "15px", fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", boxShadow: `0 6px 20px rgba(37,99,235,0.3)` }}
                >
                  Siguiente →
                </button>
              ) : metodoPago === "online" ? (
                <button
                  onClick={handlePagarEnLinea}
                  disabled={checkoutLoading}
                  style={{ width: "100%", padding: "15px", background: checkoutLoading ? "#94A3B8" : CORAL, color: "#fff", border: "none", borderRadius: "28px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "15px", fontWeight: 700, cursor: checkoutLoading ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", boxShadow: checkoutLoading ? "none" : "0 6px 20px rgba(37,99,235,0.3)" }}
                >
                  {checkoutLoading ? "⏳ Abriendo pago seguro…" : "💳 Ir a pagar en línea"}
                </button>
              ) : (
                <button
                  onClick={handleDeliverySubmit}
                  style={{ width: "100%", padding: "15px", background: "linear-gradient(135deg,#059669,#10b981)", color: "#fff", border: "none", borderRadius: "28px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "15px", fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", boxShadow: "0 6px 20px rgba(16,185,129,0.35)" }}
                >
                  🛵 Confirmar pedido por WhatsApp
                </button>
              )}
              {deliveryStep === 3 && metodoPago === "online" && checkoutError && (
                <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12.5px", color: "#DC2626", textAlign: "center", margin: "8px 0 0" }}>{checkoutError}</p>
              )}
              <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", color: "#94A3B8", textAlign: "center", margin: "8px 0 0" }}>
                {deliveryStep < 3 ? `Paso ${deliveryStep} de 3` : metodoPago === "online" ? "Pagas con tarjeta, PSE o Nequi en Wompi" : "Te enviaremos a WhatsApp para confirmar"}
              </p>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

// ─── PRODUCT MODAL ────────────────────────────────────────────────────────────
function ProductModal({ product, wishlisted, onWishlist, onAddToCart, onClose, user, onDelete, onEdit, onToggleActive, onBuyNow }) {
  const [selectedImg, setSelectedImg]     = useState(0);
  const [imgLoaded, setImgLoaded]         = useState(false);
  const [showFullscreen, setShowFullscreen] = useState(false);
  const [fsScale, setFsScale]             = useState(1);   // estado "comprometido" (solo en touchend)
  const [fsOffset, setFsOffset]           = useState({ x: 0, y: 0 });
  // Refs para DOM directo — no disparan re-renders durante el gesto
  const fsStripRef      = useRef(null);
  const fsImgRef        = useRef(null);
  const fsLiveScale     = useRef(1);
  const fsLiveOffset    = useRef({ x: 0, y: 0 });
  const fsPinchDist     = useRef(null);
  const fsPinchStart    = useRef(1);
  const fsPanStart      = useRef(null);
  const fsPanOffset     = useRef({ x: 0, y: 0 });
  const fsSwipeStartX   = useRef(null);
  const fsSwipeStartY   = useRef(null);
  const fsLastTap       = useRef(0);
  const fsSelectedRef   = useRef(0);
  const fsMouseStart    = useRef(null);
  const fsMouseDragging = useRef(false);
  const fsOverlayRef    = useRef(null);
  const [added, setAdded]                 = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [shared, setShared]               = useState(false);
  const [shareToast, setShareToast]       = useState(false);
  const [showQtyPicker, setShowQtyPicker] = useState(false);
  const [qtyPick, setQtyPick]             = useState(1);
  const [toggleLoading, setToggleLoading] = useState(false);
  const [toggleError, setToggleError]     = useState("");
  const [isMobile, setIsMobile] = useState(false);
  const [activeTab, setActiveTab]         = useState("descripcion");
  const [headerH, setHeaderH]             = useState(0);
  const [stickyBuy, setStickyBuy]         = useState(false);
  const [zoomPos, setZoomPos]             = useState(null); // {x,y} en % para lupa desktop
  const imgZoomRef                        = useRef(null);
  const modalScrollRef   = useRef(null);
  const modalSwipeY      = useRef(null);
  const swipeStartX = useRef(null);
  const swipeStartY = useRef(null);
  const [dragX, setDragX]       = useState(0);
  const [dragging, setDragging] = useState(false);
  const [pinchScale, setPinchScale]   = useState(1);
  const [pinchOffset, setPinchOffset] = useState({ x: 0, y: 0 });
  const [zoomActive, setZoomActive]   = useState(false);
  const pinchStartDist  = useRef(null);
  const pinchStartScale = useRef(1);
  const panStartPos     = useRef(null);
  const panStartOffset  = useRef({ x: 0, y: 0 });
  const lastTapTime     = useRef(0);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 640);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    const update = () => {
      if (window.innerWidth < 768) {
        setHeaderH(document.querySelector("header")?.offsetHeight ?? 0);
      } else {
        setHeaderH(0);
      }
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  // Swipe hacia abajo para cerrar (solo móvil, solo cuando scrollTop === 0)
  useEffect(() => {
    const el = modalScrollRef.current;
    if (!el || !isMobile) return;
    const onMove = (e) => {
      if (el.scrollTop > 0 || modalSwipeY.current === null) return;
      const dy = e.touches[0].clientY - modalSwipeY.current;
      if (dy > 0) {
        e.preventDefault();
        el.style.transition = "none";
        el.style.transform  = `translateY(${Math.min(dy * 0.45, 140)}px)`;
      }
    };
    el.addEventListener("touchmove", onMove, { passive: false });
    return () => el.removeEventListener("touchmove", onMove);
  }, [isMobile]);

  const isOwner = !!user && ADMIN_EMAILS.has(user.email);
  const imgs    = product.images?.length > 0 ? product.images : null;
  const savings = product.oldPrice ? product.oldPrice - product.price : 0;
  const agotado = product.stock === 0;

  const handleImgTouchStart = (e) => {
    if (e.touches.length === 2) {
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      pinchStartDist.current  = Math.hypot(dx, dy);
      pinchStartScale.current = pinchScale;
      setZoomActive(true);
      return;
    }
    const now = Date.now();
    if (now - lastTapTime.current < 280) {
      setPinchScale(1); setPinchOffset({ x: 0, y: 0 });
      lastTapTime.current = 0; return;
    }
    lastTapTime.current = now;
    if (pinchScale > 1.05) {
      panStartPos.current    = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      panStartOffset.current = { ...pinchOffset };
      setZoomActive(true);
      return;
    }
    swipeStartX.current = e.touches[0].clientX;
    swipeStartY.current = e.touches[0].clientY;
    setDragging(true);
  };
  const handleImgTouchMove = (e) => {
    if (e.touches.length === 2 && pinchStartDist.current !== null) {
      const dx   = e.touches[1].clientX - e.touches[0].clientX;
      const dy   = e.touches[1].clientY - e.touches[0].clientY;
      const dist = Math.hypot(dx, dy);
      const s    = Math.min(4, Math.max(0.8, pinchStartScale.current * (dist / pinchStartDist.current)));
      setPinchScale(s);
      return;
    }
    if (pinchScale > 1.05 && panStartPos.current) {
      const dx  = e.touches[0].clientX - panStartPos.current.x;
      const dy  = e.touches[0].clientY - panStartPos.current.y;
      const lim = 130 * (pinchScale - 1);
      setPinchOffset({
        x: Math.max(-lim, Math.min(lim, panStartOffset.current.x + dx / pinchScale)),
        y: Math.max(-lim, Math.min(lim, panStartOffset.current.y + dy / pinchScale)),
      });
      return;
    }
    if (swipeStartX.current === null || !imgs || imgs.length < 2) return;
    const dx = e.touches[0].clientX - swipeStartX.current;
    const dy = Math.abs(e.touches[0].clientY - swipeStartY.current);
    if (Math.abs(dx) < dy) return;
    const atEdge = (selectedImg === 0 && dx > 0) || (selectedImg === imgs.length - 1 && dx < 0);
    setDragX(atEdge ? dx / 3 : dx);
  };
  const handleImgTouchEnd = (e) => {
    setZoomActive(false);
    if (pinchStartDist.current !== null) {
      pinchStartDist.current = null;
      if (pinchScale < 1.1) { setPinchScale(1); setPinchOffset({ x: 0, y: 0 }); }
      return;
    }
    if (pinchScale > 1.05 && panStartPos.current) {
      panStartPos.current = null; return;
    }
    setDragging(false); setDragX(0);
    if (swipeStartX.current === null || !imgs || imgs.length < 2) {
      swipeStartX.current = null; swipeStartY.current = null; return;
    }
    const dx = e.changedTouches[0].clientX - swipeStartX.current;
    const dy = Math.abs(e.changedTouches[0].clientY - swipeStartY.current);
    if (Math.abs(dx) > 50 && Math.abs(dx) > dy) {
      if (dx < 0) setSelectedImg(i => Math.min(i + 1, imgs.length - 1));
      else         setSelectedImg(i => Math.max(i - 1, 0));
      setPinchScale(1); setPinchOffset({ x: 0, y: 0 });
    }
    swipeStartX.current = null; swipeStartY.current = null;
  };

  const handleAdd = () => {
    if (agotado) return;
    if (isMobile && !showQtyPicker) { setShowQtyPicker(true); setQtyPick(1); return; }
    for (let i = 0; i < qtyPick; i++) onAddToCart(product);
    setAdded(true);
    setShowQtyPicker(false);
    setTimeout(() => setAdded(false), 2200);
  };

  const handleShare = async () => {
    const url     = `${window.location.origin}/producto/${product.id}`;
    const caption = `¡Mira este producto! *${product.name}* — ${fmt(product.price)} 🛍️\n${url}`;
    const imgUrl  = imgs?.[selectedImg] ?? imgs?.[0];

    if (imgUrl && navigator.share) {
      try {
        const proxyUrl = `${window.location.origin}/api/og-img/${product.id}?_t=${Date.now()}`;
        const imgBlob  = await fetch(proxyUrl).then(r => { if (!r.ok) throw new Error("fetch-" + r.status); return r.blob(); });

        const blobUrl = URL.createObjectURL(imgBlob);
        const canvas  = document.createElement("canvas");
        canvas.width  = 1080;
        canvas.height = 1350;
        const ctx     = canvas.getContext("2d");
        ctx.fillStyle = "#0F172A";
        ctx.fillRect(0, 0, 1080, 1350);

        const img = new Image();
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = blobUrl; });
        URL.revokeObjectURL(blobUrl);

        const sz = Math.min(img.width, img.height);
        if (sz === 0) throw new Error("img-zero-size");
        ctx.drawImage(img, (img.width - sz) / 2, (img.height - sz) / 2, sz, sz, 0, 0, 1080, 1080);

        ctx.fillStyle = "#0F172A";
        ctx.fillRect(0, 1080, 1080, 270);
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "bold 44px sans-serif";
        ctx.fillText(product.name.length > 32 ? product.name.slice(0, 32) + "…" : product.name, 40, 1158);
        ctx.fillStyle = "#2563EB";
        ctx.font = "bold 54px sans-serif";
        ctx.fillText(fmt(product.price), 40, 1236);
        ctx.fillStyle = "#94A3B8";
        ctx.font = "24px sans-serif";
        ctx.fillText("tiendasyk.store  ·  " + url.replace("https://", ""), 40, 1308);

        const jpeg = await new Promise(res => canvas.toBlob(res, "image/jpeg", 0.88));
        if (!jpeg) throw new Error("toBlob-null");

        const file = new File([jpeg], "producto.jpg", { type: "image/jpeg" });

        // Se manda tambien el texto, aunque WhatsApp suele ignorarlo cuando el
        // envio lleva un archivo: otras apps (Telegram, correo, notas) si lo
        // respetan, y no cuesta nada. Por eso ademas se copia el enlace al
        // portapapeles y se avisa con el toast: en WhatsApp el nombre, el
        // precio y la direccion van DIBUJADOS dentro de la imagen (arriba), y
        // el enlace pegable queda a un toque.
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], text: caption });

          try {
            await navigator.clipboard?.writeText(caption);
            setShareToast(true);
            setTimeout(() => setShareToast(false), 2600);
          } catch { /* sin portapapeles: el usuario ya tiene la imagen */ }

          setShared(true);
          setTimeout(() => setShared(false), 2200);
          return;
        }
      } catch (e) {
        if (e?.name === "AbortError") return;
        // No se traga el fallo en silencio: sin esto, cualquier error aqui
        // dejaba al usuario con un texto pelado y sin ninguna pista de por que
        // no salio la foto.
        console.warn("[compartir] no se pudo enviar la imagen:", e);
      }
    }

    // Fallback: abrir WhatsApp con el texto
    window.open(`https://wa.me/?text=${encodeURIComponent(caption)}`, "_blank");
  };

  const applyImgTransform = (scale, offset, transition = "none") => {
    if (!fsImgRef.current) return;
    fsImgRef.current.style.transition = transition;
    fsImgRef.current.style.transform  = scale <= 1 ? "none" : `scale(${scale}) translate(${offset.x}px, ${offset.y}px)`;
  };

  const applyStripTransform = (idx, dragX = 0, transition = "none") => {
    if (!fsStripRef.current || !imgs) return;
    fsStripRef.current.style.transition = transition;
    fsStripRef.current.style.transform  = `translateX(calc(-${(idx / imgs.length) * 100}% + ${dragX / imgs.length}px))`;
  };

  const resetFs = (commit = true) => {
    fsLiveScale.current  = 1;
    fsLiveOffset.current = { x: 0, y: 0 };
    applyImgTransform(1, { x: 0, y: 0 }, "transform 0.25s ease");
    if (commit) { setFsScale(1); setFsOffset({ x: 0, y: 0 }); }
  };

  const fsNavigate = (dir) => {
    if (!imgs || imgs.length <= 1) return;
    const cur  = fsSelectedRef.current;
    const next = Math.max(0, Math.min(imgs.length - 1, cur + dir));
    if (next === cur) return;
    applyStripTransform(next, 0, "transform 0.35s cubic-bezier(0.25,0.46,0.45,0.94)");
    resetFs(false);
    setSelectedImg(next);
  };

  // Teclado: ←/→ navegan, Escape cierra
  useEffect(() => {
    if (!showFullscreen) return;
    const onKey = (e) => {
      if (e.key === "ArrowRight") fsNavigate(1);
      else if (e.key === "ArrowLeft") fsNavigate(-1);
      else if (e.key === "Escape") { setShowFullscreen(false); resetFs(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showFullscreen, imgs]);  // eslint-disable-line react-hooks/exhaustive-deps

  // Handlers mouse drag (desktop)
  const handleFsMouseDown = (e) => {
    if (fsLiveScale.current > 1.05) return;
    e.preventDefault();
    fsMouseStart.current    = e.clientX;
    fsMouseDragging.current = false;
    if (fsOverlayRef.current) fsOverlayRef.current.style.cursor = "grabbing";
  };

  const handleFsMouseMove = (e) => {
    if (fsMouseStart.current === null || fsLiveScale.current > 1.05) return;
    const dx = e.clientX - fsMouseStart.current;
    if (!fsMouseDragging.current && Math.abs(dx) > 5) fsMouseDragging.current = true;
    if (!fsMouseDragging.current) return;
    const cur    = fsSelectedRef.current;
    const atEdge = (cur === 0 && dx > 0) || (cur === imgs.length - 1 && dx < 0);
    applyStripTransform(cur, atEdge ? dx / 3 : dx);
  };

  const handleFsMouseUp = (e) => {
    if (fsOverlayRef.current) fsOverlayRef.current.style.cursor = imgs?.length > 1 ? "grab" : "default";
    if (fsMouseStart.current === null) return;
    const dx      = e.clientX - fsMouseStart.current;
    const dragged = fsMouseDragging.current;
    fsMouseStart.current    = null;
    fsMouseDragging.current = false;
    if (!dragged) return;
    const cur  = fsSelectedRef.current;
    const next = Math.abs(dx) > 60
      ? (dx < 0 ? Math.min(cur + 1, imgs.length - 1) : Math.max(cur - 1, 0))
      : cur;
    applyStripTransform(next, 0, "transform 0.35s cubic-bezier(0.25,0.46,0.45,0.94)");
    if (next !== cur) { resetFs(false); setSelectedImg(next); }
    else applyStripTransform(cur, 0, "transform 0.3s ease");
  };

  const handleFsTouchStart = (e) => {
    if (e.touches.length === 2) {
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      fsPinchDist.current  = Math.hypot(dx, dy);
      fsPinchStart.current = fsLiveScale.current;
      return;
    }
    const now = Date.now();
    if (now - fsLastTap.current < 280) {
      fsLastTap.current = 0;
      if (fsLiveScale.current > 1.05) resetFs();
      else {
        fsLiveScale.current  = 2.5;
        fsLiveOffset.current = { x: 0, y: 0 };
        applyImgTransform(2.5, { x: 0, y: 0 }, "transform 0.25s ease");
        setFsScale(2.5); setFsOffset({ x: 0, y: 0 });
      }
      return;
    }
    fsLastTap.current = now;
    if (fsLiveScale.current > 1.05) {
      fsPanStart.current  = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      fsPanOffset.current = { ...fsLiveOffset.current };
    } else {
      fsSwipeStartX.current = e.touches[0].clientX;
      fsSwipeStartY.current = e.touches[0].clientY;
    }
  };

  const handleFsTouchMove = (e) => {
    if (e.touches.length === 2 && fsPinchDist.current !== null) {
      const dx   = e.touches[1].clientX - e.touches[0].clientX;
      const dy   = e.touches[1].clientY - e.touches[0].clientY;
      const dist = Math.hypot(dx, dy);
      const s    = Math.min(5, Math.max(1, fsPinchStart.current * (dist / fsPinchDist.current)));
      fsLiveScale.current = s;
      applyImgTransform(s, fsLiveOffset.current);   // DOM directo — sin setState
      return;
    }
    if (fsLiveScale.current > 1.05 && fsPanStart.current) {
      const dx  = e.touches[0].clientX - fsPanStart.current.x;
      const dy  = e.touches[0].clientY - fsPanStart.current.y;
      const lim = 200 * (fsLiveScale.current - 1);
      const newOffset = {
        x: Math.max(-lim, Math.min(lim, fsPanOffset.current.x + dx / fsLiveScale.current)),
        y: Math.max(-lim, Math.min(lim, fsPanOffset.current.y + dy / fsLiveScale.current)),
      };
      fsLiveOffset.current = newOffset;
      applyImgTransform(fsLiveScale.current, newOffset);   // DOM directo — sin setState
      return;
    }
    if (fsSwipeStartX.current !== null && imgs && imgs.length > 1) {
      const dx      = e.touches[0].clientX - fsSwipeStartX.current;
      const cur     = fsSelectedRef.current;
      const atEdge  = (cur === 0 && dx > 0) || (cur === imgs.length - 1 && dx < 0);
      applyStripTransform(cur, atEdge ? dx / 3 : dx);   // DOM directo — sin setState
    }
  };

  const handleFsTouchEnd = (e) => {
    if (fsPinchDist.current !== null) {
      fsPinchDist.current = null;
      if (fsLiveScale.current < 1.15) resetFs();
      else {
        setFsScale(fsLiveScale.current);
        setFsOffset({ ...fsLiveOffset.current });
      }
      return;
    }
    if (fsLiveScale.current > 1.05 && fsPanStart.current) {
      fsPanStart.current = null;
      setFsScale(fsLiveScale.current);
      setFsOffset({ ...fsLiveOffset.current });
      return;
    }
    if (fsSwipeStartX.current === null) return;
    const dx  = e.changedTouches[0].clientX - fsSwipeStartX.current;
    const dy  = Math.abs(e.changedTouches[0].clientY - (fsSwipeStartY.current ?? 0));
    const cur = fsSelectedRef.current;
    let next  = cur;
    if (Math.abs(dx) > 50 && Math.abs(dx) > dy) next = dx < 0 ? Math.min(cur + 1, imgs.length - 1) : Math.max(cur - 1, 0);
    // Animar tira al índice final con transición
    applyStripTransform(next, 0, "transform 0.35s cubic-bezier(0.25,0.46,0.45,0.94)");
    if (next !== cur) { resetFs(false); setSelectedImg(next); }
    fsSwipeStartX.current = null; fsSwipeStartY.current = null;
  };

  return (
    <>
    <div
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: "fixed", top: headerH, left: 0, right: 0, bottom: 0, zIndex: 500,
        background: "rgba(15,15,15,0.65)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: isMobile ? "flex-end" : "center",
        justifyContent: "center",
        padding: isMobile ? 0 : "16px",
        overflow: "hidden",
      }}
    >
      <div
        ref={modalScrollRef}
        className="modal-inner"
        onScroll={e => isMobile && setStickyBuy(e.currentTarget.scrollTop > 180)}
        onTouchStart={e => {
          if (isMobile && modalScrollRef.current?.scrollTop === 0)
            modalSwipeY.current = e.touches[0].clientY;
        }}
        onTouchEnd={e => {
          if (modalSwipeY.current === null) return;
          const dy = e.changedTouches[0].clientY - modalSwipeY.current;
          const el = modalScrollRef.current;
          if (dy > 90) {
            onClose();
          } else if (el) {
            el.style.transition = "transform 0.28s ease";
            el.style.transform  = "translateY(0)";
          }
          modalSwipeY.current = null;
        }}
        style={{
          background: "#fff",
          borderRadius: isMobile ? "20px 20px 0 0" : "24px",
          width: "100%", maxWidth: isMobile ? "100%" : "1040px",
          maxHeight: isMobile ? "100%" : "92vh",
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          display: "flex",
          flexDirection: isMobile ? "column" : "row",
          position: "relative",
          boxShadow: "0 40px 100px rgba(0,0,0,0.28)",
        }}
      >
        {/* ── Drag handle (solo móvil) ── */}
        {isMobile && (
          <div style={{ display: "flex", justifyContent: "center", padding: "10px 0 2px", flexShrink: 0 }}>
            <div style={{ width: "36px", height: "4px", borderRadius: "2px", background: "#D0C8BF" }} />
          </div>
        )}

        {/* ── Toast "link copiado" tras compartir foto ── */}
        {shareToast && (
          <div style={{ position: "absolute", top: isMobile ? "56px" : "16px", left: "50%", transform: "translateX(-50%)", zIndex: 50, background: "#16A34A", color: "#fff", padding: "10px 20px", borderRadius: "24px", fontSize: "13px", fontWeight: 700, fontFamily: "var(--font-roboto), sans-serif", whiteSpace: "nowrap", pointerEvents: "none", boxShadow: "0 4px 16px rgba(22,163,74,0.4)", animation: "toastIn 0.25s ease" }}>
            📋 Link copiado — pégalo también en WhatsApp
          </div>
        )}

        {/* ── Sticky buy bar (solo móvil, aparece al scrollear) ── */}
        {isMobile && (
          <div style={{
            position: "sticky", top: 0, zIndex: 20,
            background: "rgba(255,255,255,0.97)", backdropFilter: "blur(10px)",
            borderBottom: stickyBuy ? "1px solid #EDE8E2" : "1px solid transparent",
            padding: "10px 16px",
            display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px",
            transform: stickyBuy ? "translateY(0)" : "translateY(-100%)",
            opacity: stickyBuy ? 1 : 0,
            transition: "transform 0.25s cubic-bezier(0.16,1,0.3,1), opacity 0.2s ease, border-color 0.2s ease",
            pointerEvents: stickyBuy ? "auto" : "none",
          }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 700, color: "#1A1A1A", margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {product.name}
              </p>
              <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", fontWeight: 800, color: CORAL, margin: 0 }}>
                {fmt(product.price)}
              </p>
            </div>
            <button
              onClick={handleShare}
              style={{ flexShrink: 0, width: "36px", height: "36px", borderRadius: "50%", border: `1.5px solid ${shared ? "#2D7A4F" : "#E0D8CC"}`, background: shared ? "rgba(45,122,79,0.10)" : "#fff", color: shared ? "#2D7A4F" : "#9B948E", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
            >
              {shared ? <Check size={15} /> : <Share2 size={15} />}
            </button>
            <button
              onClick={() => { if (agotado) return; onBuyNow?.(product); onClose(); }}
              disabled={agotado}
              style={{
                flexShrink: 0, padding: "9px 18px", borderRadius: "20px", border: "none",
                background: agotado ? "#CBD5E1" : "linear-gradient(135deg, #16A34A, #15803D)",
                color: "#fff", fontFamily: "var(--font-roboto), sans-serif",
                fontSize: "13px", fontWeight: 700, cursor: agotado ? "not-allowed" : "pointer",
                boxShadow: agotado ? "none" : "0 4px 14px rgba(22,163,74,0.35)",
              }}
            >
              {agotado ? "Agotado" : "Pagar"}
            </button>
          </div>
        )}
        {/* Botón cerrar */}
        <button
          onClick={onClose}
          style={{
            position: "absolute", top: "16px", right: "16px", zIndex: 10,
            background: "rgba(255,255,255,0.95)", border: "none", borderRadius: "50%",
            width: "38px", height: "38px", cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 2px 10px rgba(0,0,0,0.14)",
          }}
        >
          <X size={16} />
        </button>

        {/* ── Galería ── */}
        <div
          className="modal-gallery"
          style={{
            flex: isMobile ? "none" : "0 0 48%",
            padding: isMobile ? "16px" : "24px",
            display: "flex", flexDirection: "column", gap: "10px",
            background: "#FAF7F4",
            borderRadius: isMobile ? "20px 20px 0 0" : "24px 0 0 24px",
            flexShrink: 0,
          }}
        >
          <div
            ref={imgZoomRef}
            onTouchStart={handleImgTouchStart}
            onTouchMove={handleImgTouchMove}
            onTouchEnd={handleImgTouchEnd}
            onMouseMove={!isMobile && imgs ? (e) => {
              const rect = imgZoomRef.current?.getBoundingClientRect();
              if (!rect) return;
              setZoomPos({ x: ((e.clientX - rect.left) / rect.width) * 100, y: ((e.clientY - rect.top) / rect.height) * 100 });
            } : undefined}
            onMouseLeave={!isMobile ? () => setZoomPos(null) : undefined}
            style={{
              borderRadius: "16px", overflow: "hidden",
              height: isMobile ? 260 : 340,
              flexShrink: 0,
              position: "relative",
              display: "flex", alignItems: "center", justifyContent: "center",
              background: imgs ? "#fff" : (product.color || "#F5F0EA"),
              fontSize: isMobile ? "80px" : "96px", border: "1px solid #EDE8E2",
              touchAction: pinchScale > 1.05 ? "none" : "pan-y",
              userSelect: "none",
              cursor: !isMobile && imgs ? "crosshair" : pinchScale > 1.05 ? "grab" : "default",
            }}
          >
            {imgs ? (
              <div style={{
                position: "absolute", top: 0, left: 0, width: "100%", height: "100%",
                transform: `scale(${pinchScale}) translate(${pinchOffset.x}px, ${pinchOffset.y}px)`,
                transition: zoomActive ? "none" : "transform 0.25s cubic-bezier(0.25,0.46,0.45,0.94)",
                transformOrigin: "center",
                willChange: "transform",
              }}>
                {isMobile && imgs.length > 1 ? (
                  <div style={{
                    position: "absolute", top: 0, left: 0,
                    width: `${imgs.length * 100}%`, height: "100%",
                    display: "flex",
                    transform: `translateX(calc(-${(selectedImg / imgs.length) * 100}% + ${pinchScale > 1.05 ? 0 : dragX}px))`,
                    transition: dragging ? "none" : "transform 0.38s cubic-bezier(0.25, 0.46, 0.45, 0.94)",
                    willChange: "transform",
                  }}>
                    {imgs.map((src, i) => (
                      <div key={i} style={{ width: `${100 / imgs.length}%`, height: "100%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <img {...foto(src, 828, "(max-width: 767px) 100vw, 560px")} alt={product.name} draggable={false} onLoad={() => setImgLoaded(true)} style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <img {...foto(imgs[selectedImg], 828, "(max-width: 767px) 100vw, 560px")} alt={product.name} onLoad={() => setImgLoaded(true)} style={{ width: "100%", height: "100%", objectFit: "contain", pointerEvents: "none" }} />
                )}
                {!imgLoaded && (
                  <div className="skeleton" style={{ position: "absolute", inset: 0, borderRadius: "16px", zIndex: 2 }} />
                )}
              </div>
            ) : (
              <span style={{ filter: "drop-shadow(0 8px 20px rgba(0,0,0,0.14))" }}>{product.emoji}</span>
            )}
            {pinchScale > 1.05 && isMobile && (
              <div style={{ position: "absolute", bottom: "8px", right: "8px", background: "rgba(0,0,0,0.55)", borderRadius: "8px", padding: "3px 8px", fontSize: "11px", fontWeight: 700, color: "#fff", pointerEvents: "none", fontFamily: "var(--font-roboto), sans-serif" }}>
                {Math.round(pinchScale * 10) / 10}×
              </div>
            )}
            {/* Lupa de zoom — solo desktop */}
            {zoomPos && !isMobile && imgs && (
              <div
                style={{
                  position: "absolute",
                  left: `${zoomPos.x}%`,
                  top: `${zoomPos.y}%`,
                  transform: "translate(-50%, -50%)",
                  width: "130px", height: "130px",
                  borderRadius: "50%",
                  border: "2.5px solid rgba(255,255,255,0.85)",
                  boxShadow: "0 4px 20px rgba(0,0,0,0.25)",
                  pointerEvents: "none",
                  backgroundImage: `url(${imgs[selectedImg]})`,
                  backgroundSize: "350%",
                  backgroundPosition: `${zoomPos.x}% ${zoomPos.y}%`,
                  backgroundRepeat: "no-repeat",
                  backgroundColor: "#fff",
                  zIndex: 6,
                }}
              />
            )}
            {imgs && pinchScale <= 1.05 && (
              <button
                onClick={() => { fsLiveScale.current = 1; fsLiveOffset.current = { x: 0, y: 0 }; setFsScale(1); setFsOffset({ x: 0, y: 0 }); setShowFullscreen(true); }}
                style={{ position: "absolute", bottom: "8px", left: "8px", background: "rgba(0,0,0,0.45)", border: "none", borderRadius: "8px", padding: "5px 8px", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}
                title="Ver en pantalla completa"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
              </button>
            )}
          </div>

          {/* Puntos indicadores (móvil) / miniaturas (desktop) */}
          {imgs && imgs.length > 1 && (
            isMobile ? (
              <div style={{ display: "flex", justifyContent: "center", gap: "6px", paddingTop: "2px" }}>
                {imgs.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setSelectedImg(i)}
                    style={{
                      width: selectedImg === i ? "20px" : "8px",
                      height: "8px",
                      borderRadius: "4px",
                      background: selectedImg === i ? CORAL : "#D0C8BF",
                      border: "none", padding: 0, cursor: "pointer",
                      transition: "width 0.2s ease, background 0.2s ease",
                    }}
                  />
                ))}
              </div>
            ) : (
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {imgs.map((src, i) => (
                  <button
                    key={i}
                    onClick={() => { setSelectedImg(i); setImgLoaded(false); }}
                    style={{
                      width: "68px", height: "68px", borderRadius: "10px",
                      overflow: "hidden", padding: 0, cursor: "pointer",
                      border: selectedImg === i ? `2.5px solid ${CORAL}` : "2px solid #E0D8CC",
                      background: "none", flexShrink: 0, transition: "border 0.15s",
                    }}
                  >
                    <img {...foto(src, 64)} alt={`foto-${i + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  </button>
                ))}
              </div>
            )
          )}
        </div>

        {/* ── Info ── */}
        <div
          style={{
            flex: 1,
            padding: isMobile ? "20px 20px 80px" : "36px 32px",
            display: "flex", flexDirection: "column", gap: "18px",
          }}
        >
          {product.badge && (
            <span style={{
              display: "inline-block", width: "fit-content",
              background: product.badge.startsWith("−") ? "linear-gradient(135deg, #DC2626, #EF4444)" : "#1A1A1A",
              color: "#fff",
              fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", fontWeight: 800,
              padding: "5px 13px", borderRadius: "20px",
              boxShadow: product.badge.startsWith("−") ? "0 2px 10px rgba(220,38,38,0.35)" : "none",
            }}>
              {product.badge.startsWith("−") ? `Descuento ${product.badge.replace("− ", "")}` : product.badge}
            </span>
          )}

          <h2 style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "26px", fontWeight: 800, color: "#1A1A1A", lineHeight: 1.2, margin: 0 }}>
            {product.name}
          </h2>

          {product.rating != null && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <div style={{ display: "flex", gap: "2px" }}>
                {[1, 2, 3, 4, 5].map(s => (
                  <Star key={s} size={15}
                    fill={s <= Math.round(product.rating) ? "#F5A623" : "#EDE8E2"}
                    color={s <= Math.round(product.rating) ? "#F5A623" : "#EDE8E2"}
                  />
                ))}
              </div>
              <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#6B6560", fontWeight: 500 }}>
                {product.rating} · {product.reviews} reseñas
              </span>
            </div>
          )}

          <div>
            <div style={{ display: "flex", alignItems: "baseline", gap: "12px" }}>
              <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "34px", fontWeight: 800, color: product.oldPrice ? CORAL : "#1A1A1A" }}>
                {fmt(product.price)}
              </span>
              {product.oldPrice && (
                <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "17px", color: "#9B948E", textDecoration: "line-through" }}>
                  {fmt(product.oldPrice)}
                </span>
              )}
            </div>
            {savings > 0 && (
              <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#2D7A4F", fontWeight: 600, marginTop: "4px" }}>
                ¡Ahorras {fmt(savings)}!
              </p>
            )}
          </div>

          {/* ── Botones de compra: pagar en línea (principal) y contra entrega ── */}
          {agotado ? (
            <div style={{ width: "100%", padding: "16px 20px", borderRadius: "14px", background: "#E2E8F0", textAlign: "center", boxSizing: "border-box" }}>
              <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "16px", fontWeight: 800, color: "#475569", margin: 0 }}>Producto agotado</p>
              <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", color: "#64748B", margin: "4px 0 0" }}>Escríbenos por WhatsApp y te avisamos cuando llegue</p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {WOMPI_LISTO && (
                <button
                  onPointerDown={createRipple}
                  onClick={() => { onBuyNow?.(product, "online"); onClose(); }}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "center", gap: "10px",
                    width: "100%", padding: "15px 20px", borderRadius: "14px", border: "none",
                    background: CORAL, color: "#fff", cursor: "pointer",
                    fontFamily: "var(--font-roboto), sans-serif",
                    boxShadow: "0 6px 18px rgba(37,99,235,0.28)",
                    transition: "transform 0.15s",
                    position: "relative", overflow: "hidden",
                  }}
                  onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-1px)"; }}
                  onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; }}
                >
                  <span style={{ fontSize: "20px", lineHeight: 1 }}>💳</span>
                  <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", lineHeight: 1.25 }}>
                    <span style={{ fontSize: "16px", fontWeight: 800 }}>Pagar en línea</span>
                    <span style={{ fontSize: "11.5px", fontWeight: 500, opacity: 0.9 }}>Tarjeta · PSE · Nequi — pago seguro con Wompi</span>
                  </span>
                </button>
              )}
              <button
                onPointerDown={createRipple}
                onClick={() => { onBuyNow?.(product, "entrega"); onClose(); }}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "center", gap: "10px",
                  width: "100%", padding: WOMPI_LISTO ? "13px 20px" : "15px 20px", borderRadius: "14px",
                  border: WOMPI_LISTO ? "1.5px solid #CBD5E1" : "none",
                  background: WOMPI_LISTO ? "#fff" : CORAL,
                  color: WOMPI_LISTO ? "#1A1A1A" : "#fff", cursor: "pointer",
                  fontFamily: "var(--font-roboto), sans-serif",
                  transition: "border-color 0.15s, background 0.15s",
                  position: "relative", overflow: "hidden",
                }}
                onMouseEnter={e => { if (WOMPI_LISTO) { e.currentTarget.style.borderColor = "#94A3B8"; e.currentTarget.style.background = "#F8FAFC"; } }}
                onMouseLeave={e => { if (WOMPI_LISTO) { e.currentTarget.style.borderColor = "#CBD5E1"; e.currentTarget.style.background = "#fff"; } }}
              >
                <Truck size={19} strokeWidth={2.2} color={WOMPI_LISTO ? "#475569" : "#fff"} />
                <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", lineHeight: 1.25 }}>
                  <span style={{ fontSize: "15px", fontWeight: 700 }}>Pagar contra entrega</span>
                  <span style={{ fontSize: "11.5px", fontWeight: 400, color: WOMPI_LISTO ? "#64748B" : "rgba(255,255,255,0.9)" }}>Recíbelo en casa y paga al llegar</span>
                </span>
              </button>
            </div>
          )}

          {/* ── Tabs descripción / especificaciones / resumen ── */}
          <div>
            <div style={{ display: "flex", borderBottom: "2px solid #EDE8E2", marginBottom: "14px" }}>
              {["descripcion", "especificaciones", "resumen"].map((tab) => {
                const label = tab === "descripcion" ? "Descripción" : tab === "especificaciones" ? "Especificaciones" : "Resumen";
                const active = activeTab === tab;
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    style={{
                      fontFamily: "var(--font-roboto), sans-serif",
                      fontSize: "13px", fontWeight: active ? 700 : 500,
                      color: active ? CORAL : "#9B948E",
                      background: "none", border: "none", cursor: "pointer",
                      padding: "8px 16px 10px",
                      borderBottom: active ? `2.5px solid ${CORAL}` : "2.5px solid transparent",
                      marginBottom: "-2px", transition: "all 0.15s",
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {activeTab === "descripcion" && (
              <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", color: "#5A5A5A", lineHeight: 1.75, margin: 0 }}>
                {product.description || "Este producto no tiene descripción."}
              </p>
            )}

            {activeTab === "especificaciones" && (
              <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", color: "#5A5A5A", lineHeight: 1.75, margin: 0, whiteSpace: "pre-line" }}>
                {product.specifications || "Este producto aún no tiene especificaciones."}
              </p>
            )}

            {activeTab === "resumen" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
                {[
                  { label: "Categoría",      value: product.category || "General" },
                  { label: "Precio",         value: fmt(product.price) },
                  ...(product.oldPrice ? [{ label: "Precio anterior", value: fmt(product.oldPrice) }] : []),
                  { label: "Disponibilidad", value: product.stock > 5 ? "En stock" : product.stock > 0 ? `Solo ${product.stock} disponibles` : "Agotado" },
                  { label: "Garantía",       value: "10 días" },
                  { label: "Envío gratis",   value: "En compras mayores a $70.000" },
                ].map(({ label, value }, i) => (
                  <div
                    key={label}
                    style={{
                      display: "flex", justifyContent: "space-between", alignItems: "center",
                      padding: "10px 0",
                      borderBottom: "1px solid #F0EBE5",
                      background: i % 2 === 0 ? "transparent" : "#FAF7F4",
                      borderRadius: "4px", paddingLeft: i % 2 !== 0 ? "8px" : "0",
                      paddingRight: i % 2 !== 0 ? "8px" : "0",
                    }}
                  >
                    <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#9B948E", fontWeight: 500 }}>{label}</span>
                    <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#1A1A1A", fontWeight: 600, textAlign: "right", maxWidth: "55%" }}>{value}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {product.stock > 0 && product.stock < 5 && (
            <div style={{ display: "flex", alignItems: "center", gap: "10px", background: "#FFF0EE", borderRadius: "12px", padding: "11px 16px" }}>
              <div style={{ width: "9px", height: "9px", borderRadius: "50%", background: CORAL, flexShrink: 0, animation: "pulse-dot 1.5s ease infinite" }} />
              <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 700, color: CORAL }}>
                ¡Solo quedan {product.stock} {product.stock === 1 ? "unidad" : "unidades"}! Cómpralo antes de que se agote.
              </span>
            </div>
          )}

          <div style={{ display: "flex", gap: "10px" }}>
            <button
              onClick={() => onWishlist(product.id)}
              title={wishlisted ? "Quitar de favoritos" : "Añadir a favoritos"}
              style={{
                width: "50px", height: "50px", flexShrink: 0, borderRadius: "50%",
                border: `1.5px solid ${wishlisted ? CORAL : "#E0D8CC"}`,
                background: wishlisted ? CORAL_LIGHT : "#fff",
                color: wishlisted ? CORAL : "#9B948E",
                display: "flex", alignItems: "center", justifyContent: "center",
                cursor: "pointer", transition: "all 0.18s",
              }}
            >
              <Heart size={19} fill={wishlisted ? CORAL : "none"} />
            </button>
            <button
              onClick={handleShare}
              title="Compartir producto"
              style={{
                width: "50px", height: "50px", flexShrink: 0, borderRadius: "50%",
                border: `1.5px solid ${shared ? "#2D7A4F" : "#E0D8CC"}`,
                background: shared ? "rgba(45,122,79,0.10)" : "#fff",
                color: shared ? "#2D7A4F" : "#9B948E",
                display: "flex", alignItems: "center", justifyContent: "center",
                cursor: "pointer", transition: "all 0.18s",
              }}
            >
              {shared ? <Check size={19} /> : <Share2 size={19} />}
            </button>
            {showQtyPicker && isMobile ? (
              <div style={{ flex: 1, display: "flex", alignItems: "center", gap: "8px", background: "#F0F4FF", borderRadius: "28px", padding: "8px 14px" }}>
                <button onClick={() => setQtyPick(q => Math.max(1, q - 1))} style={{ width: "34px", height: "34px", borderRadius: "50%", border: "none", background: qtyPick > 1 ? CORAL : "#E0DAD3", color: "#fff", fontSize: "18px", cursor: qtyPick > 1 ? "pointer" : "default", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>−</button>
                <span style={{ flex: 1, textAlign: "center", fontFamily: F_UI, fontSize: "18px", fontWeight: 800, color: "#1A1A1A" }}>{qtyPick}</span>
                <button onClick={() => setQtyPick(q => product.stock != null ? Math.min(q + 1, product.stock) : q + 1)} style={{ width: "34px", height: "34px", borderRadius: "50%", border: "none", background: CORAL, color: "#fff", fontSize: "18px", cursor: "pointer", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>+</button>
                <button onPointerDown={createRipple} onClick={handleAdd} style={{ flexShrink: 0, padding: "9px 16px", background: "#2D7A4F", color: "#fff", border: "none", borderRadius: "20px", fontFamily: F_UI, fontSize: "13px", fontWeight: 700, cursor: "pointer", position: "relative", overflow: "hidden" }}>
                  <ShoppingBag size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "5px" }} />
                  Añadir {qtyPick > 1 ? `(${qtyPick})` : ""}
                </button>
              </div>
            ) : (
              <button
                onPointerDown={agotado ? undefined : createRipple}
                onClick={handleAdd}
                disabled={agotado}
                style={{
                  flex: 1, padding: "15px",
                  background: agotado ? "#E0DAD3" : added ? "#2D7A4F" : CORAL,
                  color: agotado ? "#9B948E" : "#fff", border: "none", borderRadius: "28px",
                  fontFamily: "var(--font-roboto), sans-serif", fontSize: "15px", fontWeight: 700,
                  cursor: agotado ? "not-allowed" : "pointer", transition: "background 0.25s ease",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: "9px",
                  boxShadow: agotado ? "none" : added ? "0 8px 24px rgba(45,122,79,0.35)" : "0 8px 24px rgba(37,99,235,0.35)",
                  position: "relative", overflow: "hidden",
                }}
              >
                <ShoppingBag size={18} />
                {agotado ? "Agotado" : added ? "✓ Añadido al carrito" : "Agregar al carrito"}
              </button>
            )}
          </div>

          <button
            onClick={onClose}
            style={{
              width: "100%", padding: "13px",
              background: "transparent", color: "#6B6560",
              border: "1.5px solid #E0D8CC", borderRadius: "28px",
              fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", fontWeight: 600,
              cursor: "pointer", transition: "border-color 0.2s, color 0.2s",
              display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
            }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = CORAL; e.currentTarget.style.color = CORAL; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = "#E0D8CC"; e.currentTarget.style.color = "#6B6560"; }}
          >
            ← Seguir viendo
          </button>

          <div style={{ borderTop: "1px solid #EDE8E2", paddingTop: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
            {[
              { icon: Truck,    text: "Envío gratis en compras mayores a $70.000" },
              { icon: ShoppingBag, text: "Puedes pagar al recibir" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div style={{ background: CORAL_LIGHT, borderRadius: "8px", width: "32px", height: "32px", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon size={14} color={CORAL} />
                </div>
                <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12.5px", color: "#6B6560" }}>{text}</span>
              </div>
            ))}
          </div>

          {/* Zona de administrador — solo visible para el dueño */}
          {isOwner && (
            <div style={{ borderTop: "2px dashed #EDE8E2", paddingTop: "16px" }}>
              <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", fontWeight: 700, color: "#9B948E", letterSpacing: "0.8px", textTransform: "uppercase", marginBottom: "10px" }}>
                Administrar producto
              </p>

              {/* Toggle activo / inactivo */}
              <button
                disabled={toggleLoading}
                onClick={async () => {
                  setToggleLoading(true);
                  setToggleError("");
                  const err = await onToggleActive?.(product.id, product.is_active ?? true);
                  setToggleLoading(false);
                  if (err) {
                    setToggleError(`Error: ${err.message || err.code || JSON.stringify(err)}`);
                    return;
                  }
                  onClose();
                }}
                style={{
                  display: "flex", alignItems: "center", gap: "8px",
                  width: "100%", padding: "12px 16px", marginBottom: "6px",
                  background: product.is_active !== false ? "#FFF9F0" : "#F0FDF4",
                  border: `1.5px solid ${product.is_active !== false ? "#FFCC80" : "#86EFAC"}`,
                  borderRadius: "12px", cursor: toggleLoading ? "not-allowed" : "pointer",
                  fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px",
                  fontWeight: 600, color: product.is_active !== false ? "#E65100" : "#15803D",
                  justifyContent: "center", transition: "all 0.15s",
                  opacity: toggleLoading ? 0.65 : 1,
                }}
              >
                {toggleLoading ? "Guardando..." : product.is_active !== false ? "⏸ Desactivar (ocultarlo)" : "▶ Activar (mostrarlo)"}
              </button>
              {toggleError && (
                <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", color: "#E53E3E", marginBottom: "10px", textAlign: "center" }}>
                  ⚠️ {toggleError}
                </p>
              )}

              {/* Botón editar */}
              <button
                onClick={() => { onClose(); onEdit?.(product); }}
                style={{
                  display: "flex", alignItems: "center", gap: "8px",
                  width: "100%", padding: "12px 16px", marginBottom: "10px",
                  background: "rgba(13,61,181,0.07)", border: `1.5px solid ${BLUE}`,
                  borderRadius: "12px", cursor: "pointer",
                  fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px",
                  fontWeight: 600, color: BLUE, transition: "all 0.15s",
                  justifyContent: "center",
                }}
                onMouseEnter={e => { e.currentTarget.style.background = "rgba(13,61,181,0.14)"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "rgba(13,61,181,0.07)"; }}
              >
                <Pencil size={15} /> Editar producto
              </button>

              {!confirmDelete ? (
                <button
                  onClick={() => setConfirmDelete(true)}
                  style={{
                    display: "flex", alignItems: "center", gap: "8px",
                    width: "100%", padding: "12px 16px",
                    background: "#FFF0EE", border: "1.5px solid #fcd5cf",
                    borderRadius: "12px", cursor: "pointer",
                    fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px",
                    fontWeight: 600, color: CORAL, transition: "all 0.15s",
                    justifyContent: "center",
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = "#ffe0dc"; }}
                  onMouseLeave={e => { e.currentTarget.style.background = "#FFF0EE"; }}
                >
                  <Trash2 size={16} /> Eliminar este producto
                </button>
              ) : (
                <div style={{ background: "#FFF0EE", borderRadius: "12px", padding: "16px", border: "1.5px solid #fcd5cf" }}>
                  <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13.5px", fontWeight: 700, color: CORAL, marginBottom: "4px" }}>
                    ¿Eliminar permanentemente?
                  </p>
                  <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", color: "#9B948E", marginBottom: "14px" }}>
                    Esta acción no se puede deshacer.
                  </p>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      onClick={() => setConfirmDelete(false)}
                      style={{ flex: 1, padding: "10px", border: "1.5px solid #E0D8CC", borderRadius: "10px", background: "#fff", fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 600, cursor: "pointer", color: "#6B6560" }}
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={() => onDelete(product.id)}
                      style={{ flex: 1, padding: "10px", border: "none", borderRadius: "10px", background: CORAL, fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 700, cursor: "pointer", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}
                    >
                      <Trash2 size={14} /> Sí, eliminar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>

    {/* Fullscreen image overlay */}
    {showFullscreen && imgs && (
      <div
        ref={fsOverlayRef}
        onTouchStart={handleFsTouchStart}
        onTouchMove={handleFsTouchMove}
        onTouchEnd={handleFsTouchEnd}
        onMouseDown={handleFsMouseDown}
        onMouseMove={handleFsMouseMove}
        onMouseUp={handleFsMouseUp}
        onMouseLeave={handleFsMouseUp}
        style={{ position: "fixed", inset: 0, zIndex: 1100, background: "#000", overflow: "hidden", touchAction: "none", cursor: imgs.length > 1 ? "grab" : "default" }}
      >
        {/* Botón cerrar */}
        <button
          onClick={() => { setShowFullscreen(false); resetFs(); }}
          style={{ position: "absolute", top: "16px", right: "16px", background: "rgba(255,255,255,0.15)", border: "none", borderRadius: "50%", width: "44px", height: "44px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 10 }}
        >
          <X size={20} color="#fff" />
        </button>

        {/* Indicador de zoom */}
        {fsScale > 1.05 && (
          <div style={{ position: "absolute", top: "18px", left: "18px", background: "rgba(0,0,0,0.55)", borderRadius: "8px", padding: "4px 10px", fontSize: "12px", fontWeight: 700, color: "#fff", zIndex: 10, fontFamily: "var(--font-roboto), sans-serif" }}>
            {Math.round(fsScale * 10) / 10}×
          </div>
        )}

        {/* Hint doble tap */}
        {fsScale <= 1.05 && (
          <div style={{ position: "absolute", bottom: "56px", left: "50%", transform: "translateX(-50%)", background: "rgba(0,0,0,0.45)", borderRadius: "20px", padding: "5px 14px", fontSize: "11px", color: "rgba(255,255,255,0.7)", zIndex: 10, fontFamily: "var(--font-roboto), sans-serif", whiteSpace: "nowrap" }}>
            {isMobile ? "Doble tap para zoom · Desliza para cambiar" : "← → para navegar · Arrastra para cambiar"}
          </div>
        )}

        {/* Tira horizontal de imágenes — transform controlado por DOM directo */}
        <div
          ref={el => {
            fsStripRef.current = el;
            if (el) el.style.transform = `translateX(-${(selectedImg / imgs.length) * 100}%)`;
          }}
          style={{
            display: "flex",
            width: `${imgs.length * 100}%`,
            height: "100%",
            willChange: "transform",
          }}
        >
          {imgs.map((src, i) => {
            const isActive = i === selectedImg;
            return (
              <div key={i} style={{ width: `${100 / imgs.length}%`, height: "100%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                <img
                  ref={el => {
                    if (isActive) {
                      fsImgRef.current = el;
                      fsSelectedRef.current = selectedImg;
                      // Sincronizar transform al montar / cambiar imagen
                      if (el) el.style.transform = fsScale > 1 ? `scale(${fsScale}) translate(${fsOffset.x}px, ${fsOffset.y}px)` : "none";
                    }
                  }}
                  {...foto(src, 1200, "100vw")}
                  alt={product.name}
                  draggable={false}
                  style={{
                    maxWidth: "100%", maxHeight: "100%", objectFit: "contain",
                    padding: "16px", boxSizing: "border-box", userSelect: "none",
                    transformOrigin: "center", willChange: "transform",
                  }}
                />
              </div>
            );
          })}
        </div>

        {/* Dots */}
        {imgs.length > 1 && (
          <div style={{ position: "absolute", bottom: "20px", left: "50%", transform: "translateX(-50%)", display: "flex", gap: "6px", zIndex: 10 }}>
            {imgs.map((_, i) => (
              <button
                key={i}
                onClick={() => { setSelectedImg(i); resetFs(); }}
                style={{ width: i === selectedImg ? "20px" : "8px", height: "8px", borderRadius: "4px", background: i === selectedImg ? "#fff" : "rgba(255,255,255,0.4)", border: "none", padding: 0, cursor: "pointer", transition: "width 0.2s, background 0.2s" }}
              />
            ))}
          </div>
        )}
      </div>
    )}
    </>
  );
}

// ─── LOGIN MODAL ──────────────────────────────────────────────────────────────
function LoginModal({ isOpen, onClose }) {
  const [email, setEmail]     = useState("");
  const [sent, setSent]       = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");
  const [googleLoading, setGoogleLoading] = useState(false);
  // Lo normal es entrar con Google (un toque, sin correos). El enlace por
  // correo queda escondido como respaldo.
  const [showEmail, setShowEmail] = useState(false);

  // Si el usuario vuelve atrás desde Google, el navegador restaura la página
  // tal cual: sin esto el botón se quedaría en "Abriendo Google…".
  useEffect(() => {
    const reset = () => setGoogleLoading(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    setError("");
    setGoogleLoading(true);
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: "https://tiendasyk.store" },
    });
    // Si todo va bien el navegador ya se fue a Google; aquí solo se llega con error.
    if (err) {
      setGoogleLoading(false);
      setError("No se pudo abrir Google. Intenta de nuevo.");
    }
  };

  const handleMagicLink = async (e) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) return;
    setLoading(true);
    setError("");
    const { error: err } = await supabase.auth.signInWithOtp({
      email: trimmed,
      options: { emailRedirectTo: "https://tiendasyk.store" },
    });
    setLoading(false);
    if (err) setError("No se pudo enviar el enlace. Intenta de nuevo.");
    else setSent(true);
  };

  return (
    <div
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.52)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: "16px" }}
      onClick={onClose}
    >
      <div
        style={{ background: "#fff", borderRadius: "20px", padding: "36px 32px", width: "100%", maxWidth: "400px", position: "relative" }}
        onClick={e => e.stopPropagation()}
      >
        <button onClick={onClose} style={{ position: "absolute", top: "16px", right: "16px", background: "none", border: "none", cursor: "pointer", color: "#94A3B8", display: "flex" }}>
          <X size={20} />
        </button>

        <h2 style={{ fontFamily: F_DISPLAY, fontSize: "22px", fontWeight: 700, color: BLUE, marginBottom: "6px" }}>
          Iniciar sesión
        </h2>
        <p style={{ fontFamily: F_PRICE, fontSize: "13px", color: "#64748B", marginBottom: "28px" }}>
          Un toque con tu cuenta de Google, sin contraseñas ni correos
        </p>

        {/* Google */}
        <button
          onClick={handleGoogleLogin}
          disabled={googleLoading}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "12px", width: "100%", padding: "16px 20px", border: `2px solid ${CORAL}`, borderRadius: "14px", background: "#fff", cursor: googleLoading ? "wait" : "pointer", fontFamily: F_PRICE, fontSize: "15px", fontWeight: 700, color: BLUE, marginBottom: "12px", transition: "background 0.15s", boxShadow: "0 4px 14px rgba(37,99,235,0.15)", opacity: googleLoading ? 0.7 : 1 }}
          onMouseEnter={e => e.currentTarget.style.background = "#F8FAFC"}
          onMouseLeave={e => e.currentTarget.style.background = "#fff"}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          {googleLoading ? "Abriendo Google…" : "Continuar con Google"}
        </button>
        {error && !showEmail && (
          <p style={{ fontFamily: F_PRICE, fontSize: "12px", color: "#EF4444", textAlign: "center", marginBottom: "8px" }}>{error}</p>
        )}

        {!showEmail ? (
          <button
            type="button"
            onClick={() => { setShowEmail(true); setError(""); }}
            style={{ display: "block", width: "100%", background: "none", border: "none", cursor: "pointer", fontFamily: F_PRICE, fontSize: "12.5px", color: "#64748B", textDecoration: "underline", padding: "8px 0 0" }}
          >
            ¿No usas Google? Recibir un enlace por correo
          </button>
        ) : (<>
        {/* Divisor */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px", margin: "8px 0 20px" }}>
          <div style={{ flex: 1, height: "1px", background: "#E2E8F0" }} />
          <span style={{ fontFamily: F_PRICE, fontSize: "12px", color: "#94A3B8", whiteSpace: "nowrap" }}>o usa tu correo</span>
          <div style={{ flex: 1, height: "1px", background: "#E2E8F0" }} />
        </div>

        {/* Magic link */}
        {sent ? (
          <div style={{ background: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: "12px", padding: "20px", textAlign: "center" }}>
            <div style={{ fontSize: "32px", marginBottom: "8px" }}>📬</div>
            <p style={{ fontFamily: F_PRICE, fontSize: "14px", fontWeight: 700, color: "#15803D", marginBottom: "4px" }}>¡Enlace enviado!</p>
            <p style={{ fontFamily: F_PRICE, fontSize: "13px", color: "#166534" }}>
              Revisa tu correo <strong>{email}</strong> y haz clic en el enlace para ingresar.
            </p>
          </div>
        ) : (
          <form onSubmit={handleMagicLink}>
            <input
              type="email"
              placeholder="tucorreo@gmail.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              style={{ width: "100%", padding: "13px 16px", border: "1.5px solid #E2E8F0", borderRadius: "12px", fontFamily: F_PRICE, fontSize: "14px", color: BLUE, outline: "none", boxSizing: "border-box", marginBottom: "12px" }}
              onFocus={e => e.target.style.borderColor = CORAL}
              onBlur={e => e.target.style.borderColor = "#E2E8F0"}
            />
            {error && <p style={{ fontFamily: F_PRICE, fontSize: "12px", color: "#EF4444", marginBottom: "10px" }}>{error}</p>}
            <button
              type="submit"
              disabled={loading}
              style={{ width: "100%", padding: "13px", background: CORAL, color: "#fff", border: "none", borderRadius: "12px", fontFamily: F_PRICE, fontSize: "14px", fontWeight: 700, cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1, transition: "opacity 0.15s" }}
            >
              {loading ? "Enviando…" : "Enviar enlace de acceso"}
            </button>
          </form>
        )}
        </>)}

        <p style={{ fontFamily: F_PRICE, fontSize: "11px", color: "#94A3B8", textAlign: "center", marginTop: "20px" }}>
          Solo para administradores de Tienda S&K
        </p>
      </div>
    </div>
  );
}

// ─── ORDER HISTORY ────────────────────────────────────────────────────────────
function OrderHistory({ onClose }) {
  const [orders, setOrders]     = useState([]);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(50)
      .then(({ data }) => { setOrders(data ?? []); setLoading(false); });
  }, []);

  const fmt2 = n => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
  // Estados que escribe /api/checkout/verify (paid, declined…) más los antiguos.
  const statusColor = {
    pending: "#F59E0B", paid: "#16A34A", completed: "#16A34A",
    declined: "#EF4444", voided: "#64748B", error: "#EF4444", failed: "#EF4444",
    revisar: "#EA580C",
  };
  const statusLabel = {
    pending: "Pendiente de pago", paid: "Pagado", completed: "Completado",
    declined: "Rechazado", voided: "Anulado", error: "Error en el pago", failed: "Fallido",
    revisar: "⚠ Por revisar",
  };

  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 1100, background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }} />
      <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 1101, background: "#fff", borderRadius: "20px", width: "min(680px, 95vw)", maxHeight: "82vh", display: "flex", flexDirection: "column", boxShadow: "0 24px 64px rgba(0,0,0,0.22)", animation: "shortcutsIn 0.2s ease" }}>
        <div style={{ padding: "20px 24px", borderBottom: "1px solid #EDE8E2", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#EFF6FF", borderRadius: "20px 20px 0 0" }}>
          <div>
            <h2 style={{ fontFamily: F_UI, fontSize: "17px", fontWeight: 800, color: "#1A1A1A", margin: 0 }}>📋 Historial de pedidos</h2>
            <p style={{ fontFamily: F_UI, fontSize: "12px", color: "#6B6560", margin: "3px 0 0" }}>{orders.length} pedido{orders.length !== 1 ? "s" : ""} registrado{orders.length !== 1 ? "s" : ""}</p>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer" }}><X size={20} color="#6B6560" /></button>
        </div>
        <div style={{ overflowY: "auto", flex: 1 }}>
          {loading ? (
            <div style={{ padding: "40px", textAlign: "center", fontFamily: F_UI, color: "#9B948E" }}>Cargando pedidos…</div>
          ) : orders.length === 0 ? (
            <div style={{ padding: "40px", textAlign: "center", fontFamily: F_UI, color: "#9B948E" }}>No hay pedidos aún</div>
          ) : orders.map(o => {
            const items = Array.isArray(o.items) ? o.items : [];
            const date  = o.created_at ? new Date(o.created_at).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" }) : "—";
            return (
              <div key={o.id || o.reference} style={{ padding: "16px 24px", borderBottom: "1px solid #F5F0EA" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "4px" }}>
                      <span style={{ fontFamily: F_UI, fontSize: "12px", fontWeight: 700, color: "#1A1A1A", fontVariantNumeric: "tabular-nums" }}>{o.reference ?? "—"}</span>
                      {o.status && <span style={{ fontSize: "10px", fontWeight: 700, background: (statusColor[o.status] ?? "#64748B") + "20", color: statusColor[o.status] ?? "#64748B", borderRadius: "8px", padding: "2px 7px" }}>{statusLabel[o.status] ?? o.status}</span>}
                      <span style={{ fontFamily: F_UI, fontSize: "11px", color: "#9B948E" }}>{date}</span>
                    </div>
                    <p style={{ fontFamily: F_UI, fontSize: "12px", color: "#6B6560", margin: 0 }}>
                      {items.map(i => `${i.quantity ?? 1}× ${i.name}`).join(" · ").slice(0, 80) || "Sin detalle"}
                    </p>
                    {o.shipping ? (
                      <div style={{ fontFamily: F_UI, fontSize: "11.5px", color: "#475569", margin: "6px 0 0", lineHeight: 1.5, background: "#F8FAFC", borderRadius: "8px", padding: "6px 10px" }}>
                        <div>👤 <strong>{o.shipping.nombre}</strong> · <a href={`https://wa.me/57${String(o.shipping.telefono).replace(/\D/g, "").slice(-10)}`} target="_blank" rel="noopener noreferrer" style={{ color: "#16A34A", fontWeight: 600 }}>{o.shipping.telefono}</a>{o.shipping.correo ? ` · ${o.shipping.correo}` : ""}</div>
                        <div>📍 {o.shipping.direccion}{o.shipping.referencia ? ` (${o.shipping.referencia})` : ""} — {o.shipping.ciudad}, {o.shipping.departamento}</div>
                        {(o.shipping.adicional || o.shipping.notas) && <div>📝 {[o.shipping.adicional, o.shipping.notas].filter(Boolean).join(" · ")}</div>}
                      </div>
                    ) : o.user_email && <p style={{ fontFamily: F_UI, fontSize: "11px", color: "#9B948E", margin: "2px 0 0" }}>{o.user_email}</p>}
                  </div>
                  {/* total_amount se guarda en centavos (lo que cobra Wompi). */}
                  <span style={{ fontFamily: F_UI, fontSize: "14px", fontWeight: 800, color: "#1A1A1A", flexShrink: 0 }}>{fmt2((o.total_amount ?? 0) / 100)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

// ─── APP ROOT ─────────────────────────────────────────────────────────────────
// zona = "tienda" (la normal, en /) o "adultos" (el Sex Shop, en /sex-shop).
export default function App({ zona = "tienda" }) {
  const esAdultos = zona === "adultos";
  const [activeCategory, setActiveCategory]   = useState("all");
  const [gridFading, setGridFading]           = useState(false);

  const handleCategoryChange = (id) => {
    if (id !== activeCategory) {
      const cat = ALL_CATEGORIES.find(c => c.id === id) ?? { label: id };
      setCategoryToast(cat.label);
      setTimeout(() => setCategoryToast(null), 1300);
      document.querySelectorAll(".fade-in-up").forEach(el => el.classList.remove("visible"));
    }
    setGridFading(true);
    setTimeout(() => { setActiveCategory(id); setGridFading(false); }, 120);
  };

  const handleNavCategorySelect = (id) => {
    setGridFading(true);
    setTimeout(() => {
      setActiveCategory(id);
      setGridFading(false);
      document.getElementById("productos")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
  };
  const [searchQuery, setSearchQuery]         = useState("");
  const [sortBy, setSortBy]                   = useState("newest");
  const [viewMode, setViewMode]               = useState("grid"); // "grid" | "list"
  const [cart, setCart]                       = useState(() => {
    try {
      const saved = localStorage.getItem("sk_cart");
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [showCart, setShowCart]               = useState(false);
  const [quickBuyProduct, setQuickBuyProduct] = useState(null);
  const [menuOpen, setMenuOpen]               = useState(false);
  const [wishlist, setWishlist]               = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("sk_wishlist") || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch { return []; }
  });
  const [user, setUser]                       = useState(null);
  const [showPublish, setShowPublish]         = useState(false);
  const [showUncategorized, setShowUncategorized] = useState(false);
  const [showCouponManager, setShowCouponManager] = useState(false);
  const [dbCoupons, setDbCoupons]             = useState([]);
  const [dbProducts, setDbProducts]           = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productsError, setProductsError]     = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [editingProduct, setEditingProduct]   = useState(null);
  const [showScrollTop, setShowScrollTop]     = useState(false);
  const [cartBounce, setCartBounce]           = useState(false);
  const [cartToast, setCartToast]             = useState(null);
  const [showLoginModal, setShowLoginModal]   = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [showSortSheet, setShowSortSheet]     = useState(false);
  const [pullY, setPullY]                     = useState(0);
  const [isRefreshing, setIsRefreshing]       = useState(false);
  const [isOnline, setIsOnline]               = useState(true);
  const [visibleCount, setVisibleCount]       = useState(12);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const pullStart                             = useRef(null);
  const [loadMoreEl, setLoadMoreEl]           = useState(null);
  const loadMoreRef                           = useCallback((node) => setLoadMoreEl(node), []);
  const deferredPrompt                        = useRef(null);
  const wasModalOpen                          = useRef(false);
  const catSwipeStartX                        = useRef(null);
  const catSwipeStartY                        = useRef(null);
  const [priceMin, setPriceMin]               = useState("");
  const [priceMax, setPriceMax]               = useState("");
  const [gridCols, setGridCols]               = useState(4);
  const [focusedCardIdx, setFocusedCardIdx]   = useState(-1);
  const [showShortcuts, setShowShortcuts]     = useState(false);
  const [contextMenu, setContextMenu]         = useState(null);
  const [flyCart, setFlyCart]                 = useState(null);
  const [showPriceSheet, setShowPriceSheet]   = useState(false);
  const [sheetPriceMin, setSheetPriceMin]     = useState("");
  const [sheetPriceMax, setSheetPriceMax]     = useState("");
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedIds, setSelectedIds]         = useState([]);
  const [showOrders, setShowOrders]           = useState(false);
  const [darkMode, setDarkMode]               = useState(() => { try { return localStorage.getItem("sk_dark") === "1"; } catch { return false; } });
  const [categoryToast, setCategoryToast]     = useState(null);
  const [cartReminder, setCartReminder]       = useState(false);
  const [isListening, setIsListening]         = useState(false);
  const cartBtnTouchY                         = useRef(null);
  const sortedProductsRef                     = useRef([]);

  // Aviso de edad del Sex Shop. null = aún sin comprobar: mientras tanto la
  // sección se tapa entera, para que no se vea nada antes de confirmar. Se
  // guarda solo para esta sesión del navegador, no para siempre.
  const [edadOk, setEdadOk] = useState(null);
  useEffect(() => {
    if (!esAdultos) return;
    let ok = false;
    try { ok = sessionStorage.getItem("sk_18") === "1"; } catch {}
    setEdadOk(ok);
  }, [esAdultos]);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const goOnline  = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online",  goOnline);
    window.addEventListener("offline", goOffline);
    return () => { window.removeEventListener("online", goOnline); window.removeEventListener("offline", goOffline); };
  }, []);

  // Dark mode — persistir preferencia
  useEffect(() => {
    try { localStorage.setItem("sk_dark", darkMode ? "1" : "0"); } catch {}
  }, [darkMode]);

  // Recordatorio carrito abandonado
  useEffect(() => {
    if (cart.length > 0) {
      try { localStorage.setItem("sk_cart_ts", String(Date.now())); } catch {}
    }
  }, [cart.length]);

  useEffect(() => {
    const checkReminder = () => {
      if (cart.length === 0) return;
      try {
        const ts = parseInt(localStorage.getItem("sk_cart_ts") ?? "0", 10);
        const shown = localStorage.getItem("sk_cart_remind");
        if (!shown && Date.now() - ts > 15 * 60 * 1000) {
          setCartReminder(true);
          localStorage.setItem("sk_cart_remind", "1");
          setTimeout(() => setCartReminder(false), 6000);
        }
      } catch {}
    };
    const handler = () => { if (document.visibilityState === "visible") checkReminder(); };
    document.addEventListener("visibilitychange", handler);
    return () => document.removeEventListener("visibilitychange", handler);
  }, [cart.length]);

  // Back button cierra modales en móvil
  useEffect(() => {
    const open = !!(selectedProduct || showCart || showMobileSearch || menuOpen);
    if (open && !wasModalOpen.current) {
      window.history.pushState({ skModal: true }, "");
    }
    wasModalOpen.current = open;
  }, [selectedProduct, showCart, showMobileSearch, menuOpen]);

  useEffect(() => {
    const handlePop = () => {
      if (selectedProduct) { setSelectedProduct(null); return; }
      if (showCart)        { setShowCart(false); return; }
      if (showMobileSearch){ setShowMobileSearch(false); return; }
      if (menuOpen)        { setMenuOpen(false); return; }
    };
    window.addEventListener("popstate", handlePop);
    return () => window.removeEventListener("popstate", handlePop);
  }, [selectedProduct, showCart, showMobileSearch, menuOpen]);

  // PWA install prompt
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      deferredPrompt.current = e;
      try { if (!localStorage.getItem("sk_install_dismissed")) setShowInstallBanner(true); } catch {}
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  // Infinite scroll — cargar más al llegar al final
  useEffect(() => {
    if (!loadMoreEl) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) setVisibleCount(prev => prev + 8);
    }, { threshold: 0.1, rootMargin: "300px 0px" });
    observer.observe(loadMoreEl);
    return () => observer.disconnect();
  }, [loadMoreEl, visibleCount]);

  const handleVoiceSearch = () => {
    const SR = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.lang = "es-CO"; rec.interimResults = false; rec.maxAlternatives = 1;
    setIsListening(true);
    rec.start();
    rec.onresult = (e) => { setSearchQuery(e.results[0][0].transcript); setIsListening(false); };
    rec.onerror  = () => setIsListening(false);
    rec.onend    = () => setIsListening(false);
  };

  // Reset visibleCount y focusedCardIdx al cambiar filtros
  useEffect(() => { setVisibleCount(12); setFocusedCardIdx(-1); }, [activeCategory, searchQuery, sortBy, priceMin, priceMax]);

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  useEffect(() => {
    try { localStorage.setItem("sk_cart", JSON.stringify(cart)); } catch {}
  }, [cart]);

  // Favoritos: antes vivían solo en memoria y se perdían al recargar la página.
  useEffect(() => {
    try { localStorage.setItem("sk_wishlist", JSON.stringify(wishlist)); } catch {}
  }, [wishlist]);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 400);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const fetchProducts = async () => {
    try {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setDbProducts(data ?? []);
      setProductsError(false);
      setCart(prev => sincronizarCarrito(prev, data ?? []));
    } catch (error) {
      // Se deja lo que ya hubiera en pantalla y se avisa. Antes un fallo aquí
      // mostraba los 6 productos de ejemplo del código, con precios inventados,
      // y el cliente podía pedirlos por WhatsApp; y si la red se caía del todo,
      // la página se quedaba cargando para siempre.
      console.error("No se pudieron cargar los productos:", error);
      setProductsError(true);
    } finally {
      setLoadingProducts(false);
    }
  };

  const fetchCoupons = async () => {
    const { data } = await supabase.from("coupons").select("*").order("created_at", { ascending: false });
    if (data) setDbCoupons(data);
  };

  const handleToggleActive = async (productId, currentState) => {
    const { error } = await supabase.rpc("toggle_product_active", {
      product_id: productId,
      new_state: !currentState,
    });
    if (error) return error;
    fetchProducts();
    return null;
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN")       setUser(session?.user ?? null);
      if (event === "SIGNED_OUT")      setUser(null);
      if (event === "TOKEN_REFRESHED") setUser(session?.user ?? null);
    });

    fetchProducts();
    fetchCoupons();

    const channel = supabase
      .channel("products-changes")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "products" }, fetchProducts)
      .subscribe();

    return () => {
      subscription.unsubscribe();
      supabase.removeChannel(channel);
    };
  }, []);

  const handleLogin = () => setShowLoginModal(true);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  const isAdmin = !!user && ADMIN_EMAILS.has(user.email);

  const displayProducts = dbProducts.length > 0
    ? dbProducts.map(p => ({
        id:             p.id,
        category:       p.category,
        name:           p.name,
        price:          p.price,
        oldPrice:       p.old_price ?? null,
        badge:          p.badge,
        images:         p.images ?? [],
        description:    p.description,
        specifications: p.specifications ?? null,
        stock:          p.stock,
        is_active:      p.is_active ?? true,
        user_id:        p.user_id,
        created_at:     p.created_at,
      }))
    : [];

  // Cada zona ve solo lo suyo: la tienda normal nunca enseña el Sex Shop, ni
  // siquiera en el buscador, y el Sex Shop solo enseña sus productos.
  const zonaProducts = displayProducts.filter(p => esAdultos === esDeAdultos(p));

  const priceMinN = priceMin ? parseInt(priceMin, 10) : null;
  const priceMaxN = priceMax ? parseInt(priceMax, 10) : null;

  const filteredProducts = zonaProducts.filter(p => {
    if (!isAdmin && !p.is_active) return false;
    if (priceMinN !== null && p.price < priceMinN) return false;
    if (priceMaxN !== null && p.price > priceMaxN) return false;
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return (
        p.name?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        p.badge?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q)
      );
    }
    if (activeCategory === "favoritos")  return wishlist.includes(p.id);
    if (activeCategory === "ofertas")    return p.oldPrice != null && p.oldPrice > p.price;
    if (activeCategory === "inactivos")  return p.is_active === false;
    return activeCategory === "all" || p.category === activeCategory;
  });

  const sortedProducts = [...filteredProducts].sort((a, b) => {
    if (sortBy === "price_asc")  return a.price - b.price;
    if (sortBy === "price_desc") return b.price - a.price;
    if (!a.created_at || !b.created_at) return 0;
    return new Date(b.created_at) - new Date(a.created_at);
  });
  sortedProductsRef.current = sortedProducts;

  // Las tarjetas empiezan transparentes (.fade-in-up) y aparecen al entrar en
  // pantalla. Hay que volver a observar cada vez que el scroll infinito añade
  // tarjetas (visibleCount): sin eso, de la 13 en adelante se quedaban en
  // opacidad 0 y se veía un hueco en blanco debajo de los primeros productos.
  useEffect(() => {
    const cards = document.querySelectorAll(".fade-in-up:not(.visible)");
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("visible"); observer.unobserve(e.target); } });
    }, { threshold: 0.06 });
    cards.forEach(c => observer.observe(c));
    return () => observer.disconnect();
  }, [sortedProducts.length, activeCategory, searchQuery, visibleCount, viewMode, loadingProducts]);

  useEffect(() => {
    if (displayProducts.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const pid = params.get("p");
    if (!pid) return;
    const found = displayProducts.find(p => p.id === pid);
    if (found && esDeAdultos(found) !== esAdultos) {
      // El enlace apunta a un producto de la otra zona: se manda allí.
      window.location.replace(`${esDeAdultos(found) ? ADULT_PATH : "/"}?p=${pid}`);
      return;
    }
    if (found) {
      setSelectedProduct(found);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [displayProducts.length]);

  // Atajos de teclado globales + navegación con teclado en el grid
  useEffect(() => {
    const handler = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      const isTyping = tag === "input" || tag === "textarea" || document.activeElement?.isContentEditable;

      if (e.key === "/" && !isTyping) { e.preventDefault(); document.getElementById("main-search-input")?.focus(); return; }
      if (e.key === "?" && !isTyping) { setShowShortcuts(v => !v); return; }

      if (e.key === "Escape") {
        if (showShortcuts)         { setShowShortcuts(false); return; }
        if (contextMenu)           { setContextMenu(null); return; }
        if (selectedProduct)       { setSelectedProduct(null); return; }
        if (showCart)              { setShowCart(false); return; }
        if (searchQuery)           { setSearchQuery(""); return; }
        if (focusedCardIdx >= 0)   { setFocusedCardIdx(-1); return; }
      }

      if (!isTyping && !selectedProduct && !showCart && !showMobileSearch && viewMode === "grid") {
        const maxIdx = sortedProductsRef.current.length - 1;
        if (e.key === "ArrowRight") { e.preventDefault(); setFocusedCardIdx(i => i < 0 ? 0 : Math.min(i + 1, maxIdx)); return; }
        if (e.key === "ArrowLeft")  { e.preventDefault(); setFocusedCardIdx(i => i < 0 ? 0 : Math.max(i - 1, 0)); return; }
        if (e.key === "ArrowDown")  { e.preventDefault(); setFocusedCardIdx(i => i < 0 ? 0 : Math.min(i + gridCols, maxIdx)); return; }
        if (e.key === "ArrowUp")    { e.preventDefault(); setFocusedCardIdx(i => i < 0 ? 0 : Math.max(i - gridCols, 0)); return; }

        if (focusedCardIdx >= 0) {
          const fp = sortedProductsRef.current[focusedCardIdx];
          if (fp) {
            if (e.key === "Enter")                        { setSelectedProduct(fp); return; }
            if ((e.key === "a" || e.key === "A") && !isTyping) { handleAddToCart(fp); e.preventDefault(); return; }
            if ((e.key === "f" || e.key === "F") && !isTyping) { toggleWishlist(fp.id); e.preventDefault(); return; }
          }
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [selectedProduct, showCart, searchQuery, showShortcuts, contextMenu, focusedCardIdx, gridCols, viewMode, showMobileSearch]);

  // Guarda producto en "vistos recientemente" cuando se abre el modal
  useEffect(() => {
    if (!selectedProduct) return;
    try {
      const raw  = localStorage.getItem("sk_rv");
      const prev = raw ? JSON.parse(raw) : [];
      const next = [selectedProduct.id, ...prev.filter(id => id !== selectedProduct.id)].slice(0, 8);
      localStorage.setItem("sk_rv", JSON.stringify(next));
    } catch {}
  }, [selectedProduct?.id]);

  const heroStats = {
    products:   zonaProducts.length,
    categories: new Set(zonaProducts.map(p => p.category)).size,
  };

  const handleAddToCart = (product, fromEl = null) => {
    // Un producto agotado no entra al carrito venga de donde venga el clic: las
    // tarjetas bloqueaban el botón, pero la ficha del producto no.
    if (product.stock === 0) return;
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        if (product.stock != null && existing.quantity >= product.stock) return prev;
        return prev.map(item =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
    if (navigator.vibrate) navigator.vibrate(50);
    setCartBounce(true);
    setTimeout(() => setCartBounce(false), 600);
    setCartToast(product.name);
    setTimeout(() => setCartToast(null), 2500);

    if (fromEl && window.innerWidth > 800) {
      const from = fromEl.getBoundingClientRect();
      const cartBtn = document.getElementById("cart-icon-btn");
      const to = cartBtn?.getBoundingClientRect();
      if (to) {
        setFlyCart({
          fromX: from.left + from.width / 2,
          fromY: from.top + from.height / 2,
          dx: (to.left + to.width / 2) - (from.left + from.width / 2),
          dy: (to.top + to.height / 2) - (from.top + from.height / 2),
          src: product.images?.[0] ?? null,
          emoji: product.emoji,
          key: Date.now(),
        });
        setTimeout(() => setFlyCart(null), 720);
      }
    }
  };

  const handleDeleteProduct = async (productId) => {
    const { data, error } = await supabase
      .from("products")
      .delete()
      .eq("id", productId)
      .select("id");
    // Con RLS, un borrado sin permiso no da error: devuelve 0 filas.
    if (error || !data?.length) {
      window.alert("No se pudo eliminar el producto" + (error ? ": " + error.message : " (sin permiso o ya no existe).") + " Inténtalo de nuevo.");
      return false;
    }
    setSelectedProduct(null);
    fetchProducts();
    return true;
  };

  const handleDuplicate = async (product) => {
    const { name, category, price, old_price, stock, badge, images, description, specifications, emoji } = product;
    const { error } = await supabase.from("products").insert({
      name: name + " (copia)", category, price, old_price: old_price ?? null,
      stock: stock ?? 0, badge: badge ?? null, images: images ?? [],
      description: description ?? "", specifications: specifications ?? null,
      emoji: emoji ?? null, is_active: false, user_id: user?.id,
    });
    if (!error) { setTimeout(fetchProducts, 600); }
  };

  const handleQuickSave = async (productId, fields) => {
    await supabase.from("products").update(fields).eq("id", productId);
    fetchProducts();
  };

  const handleBulkAction = async (action) => {
    if (selectedIds.length === 0) return;
    if (action === "delete") {
      if (!window.confirm(`¿Eliminar ${selectedIds.length} producto(s)?`)) return;
      for (const id of selectedIds) await supabase.from("products").delete().eq("id", id);
    } else {
      const newState = action === "activate";
      for (const id of selectedIds) await supabase.rpc("toggle_product_active", { product_id: id, new_state: newState });
    }
    setSelectedIds([]);
    setMultiSelectMode(false);
    fetchProducts();
  };

  const handleRemoveFromCart = (productId) =>
    setCart(prev => prev.filter(item => item.id !== productId));

  const handleUpdateQty = (productId, newQty) => {
    if (newQty <= 0) { handleRemoveFromCart(productId); return; }
    setCart(prev =>
      prev.map(item => {
        if (item.id !== productId) return item;
        const max = item.stock != null ? item.stock : newQty;
        return { ...item, quantity: Math.min(newQty, max) };
      })
    );
  };

  const toggleWishlist = (id) => setWishlist(prev =>
    prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
  );

  return (
    <>
      <style>{`
        /* La fuente DM Sans se carga con next/font desde layout.tsx, servida
           por el propio dominio. El @import a fonts.googleapis.com que había
           aquí lo bloqueaba la política de seguridad del sitio (y esta página
           ni siquiera la usa: se maqueta con las variables --font-*). */
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #FAF7F4; }

        /* ── Grid ── */
        .grid-products {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 20px;
          width: 100%;
        }
        /* Laptop y monitor medio: 3 columnas hasta 1440px */
        @media (max-width: 1440px) {
          .grid-products { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        }
        @media (max-width: 800px) {
          .grid-products { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 480px) {
          .grid-products { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
        }

        /* ── Carrito: animaciones ── */
        @keyframes cart-bounce {
          0%   { transform: scale(1); }
          30%  { transform: scale(1.35) rotate(-8deg); }
          60%  { transform: scale(1.15) rotate(6deg); }
          100% { transform: scale(1) rotate(0deg); }
        }
        @keyframes badge-pop {
          0%   { transform: scale(0.5); opacity: 0.5; }
          60%  { transform: scale(1.4); }
          100% { transform: scale(1); opacity: 1; }
        }
        .cart-bounce { animation: cart-bounce 0.5s cubic-bezier(0.36,0.07,0.19,0.97); }
        .badge-pop   { animation: badge-pop 0.4s cubic-bezier(0.36,0.07,0.19,0.97); }

        /* ── Keyframes ── */
        @keyframes float {
          0%,100% { transform: translateY(0px) rotate(0deg); }
          33%      { transform: translateY(-14px) rotate(4deg); }
          66%      { transform: translateY(-7px) rotate(-3deg); }
        }
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(32px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        @keyframes slideUp {
          from { transform: translateY(100%); }
          to   { transform: translateY(0); }
        }
        @keyframes marquee {
          from { transform: translateX(0); }
          to   { transform: translateX(-50%); }
        }
        @keyframes shimmer-btn {
          0%   { background-position: -200% center; }
          100% { background-position:  200% center; }
        }
        @keyframes confettiFall {
          0%   { transform: translateY(0) rotate(0deg); opacity: 1; }
          80%  { opacity: 1; }
          100% { transform: translateY(520px) rotate(540deg); opacity: 0; }
        }
        /* ── Dark mode — inversión de color ── */
        .dark { filter: invert(1) hue-rotate(180deg); }
        .dark img,
        .dark [class*="next-image"],
        .dark video { filter: invert(1) hue-rotate(180deg); }
        @keyframes progressBar {
          0%   { width: 0%; opacity: 1; }
          80%  { width: 75%; opacity: 1; }
          100% { width: 75%; opacity: 1; }
        }
        @keyframes progressDone {
          0%   { width: 75%; opacity: 1; }
          80%  { width: 100%; opacity: 1; }
          100% { width: 100%; opacity: 0; }
        }
        @keyframes heartFlash {
          0%   { opacity: 0; transform: scale(0.3); }
          40%  { opacity: 1; transform: scale(1.4); }
          70%  { opacity: 0.9; transform: scale(0.9); }
          100% { opacity: 0; transform: scale(1.1); }
        }
        @keyframes flyToCart {
          0%   { opacity: 1; transform: translate(-50%,-50%) scale(1); }
          75%  { opacity: 0.85; transform: translate(calc(var(--fly-dx) - 50%), calc(var(--fly-dy) - 50%)) scale(0.3); }
          100% { opacity: 0;  transform: translate(calc(var(--fly-dx) - 50%), calc(var(--fly-dy) - 50%)) scale(0.05); }
        }
        @keyframes shortcutsIn {
          from { opacity: 0; transform: scale(0.95) translateY(-8px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
        /* ── Zoom icon en product card ── */
        .pc-zoom-icon {
          position: absolute; bottom: 8px; right: 8px; z-index: 4;
          background: rgba(255,255,255,0.92); border-radius: 50%;
          width: 28px; height: 28px;
          display: flex; align-items: center; justify-content: center;
          opacity: 0; transition: opacity 0.2s ease;
          pointer-events: none;
          box-shadow: 0 2px 8px rgba(0,0,0,0.12);
        }
        @media (max-width: 800px) { .pc-zoom-icon { display: none !important; } }
        /* ── Densidad de columnas (desktop) ── */
        @media (min-width: 801px) {
          .grid-cols-2 .grid-products { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
          .grid-cols-3 .grid-products { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; }
          .grid-cols-4 .grid-products { grid-template-columns: repeat(4, minmax(0, 1fr)) !important; }
          .grid-cols-5 .grid-products { grid-template-columns: repeat(5, minmax(0, 1fr)) !important; }
        }
        @keyframes pulse-dot {
          0%,100% { box-shadow: 0 0 0 0 rgba(37,99,235,0.55); }
          60%     { box-shadow: 0 0 0 7px rgba(37,99,235,0); }
        }
        @keyframes slideInRight {
          from { transform: translateX(100%); opacity: 0; }
          to   { transform: translateX(0);    opacity: 1; }
        }
        @keyframes scaleIn {
          from { opacity: 0; transform: scale(0.93); }
          to   { opacity: 1; transform: scale(1); }
        }
        @keyframes gradientMove {
          0%,100% { background-position: 0% 50%; }
          50%     { background-position: 100% 50%; }
        }

        /* ── Skeleton shimmer ── */
        @keyframes skeleton-shimmer {
          0%   { background-position: -600px 0; }
          100% { background-position:  600px 0; }
        }
        .skeleton {
          background: linear-gradient(90deg, #EDE8E2 25%, #E0DAD3 50%, #EDE8E2 75%);
          background-size: 600px 100%;
          animation: skeleton-shimmer 1.5s ease-in-out infinite;
        }

        /* ── Animaciones de entrada ── */
        .fade-up   { animation: fadeInUp 0.65s cubic-bezier(0.16,1,0.3,1) both; }
        .fade-up-2 { animation: fadeInUp 0.65s cubic-bezier(0.16,1,0.3,1) 0.12s both; }
        .fade-up-3 { animation: fadeInUp 0.65s cubic-bezier(0.16,1,0.3,1) 0.24s both; }
        .fade-up-4 { animation: fadeInUp 0.65s cubic-bezier(0.16,1,0.3,1) 0.36s both; }

        /* ── Product card ── */
        .product-card {
          transition: transform 0.28s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.28s ease;
          cursor: pointer;
        }
        .pc-price-row {
          display: flex; align-items: center; justify-content: space-between;
        }
        .pc-price { font-size: 16px; }
        .pc-old-price { font-size: 12px; }
        .pc-add-btn { padding: 7px 14px; font-size: 12px; }
        @media (max-width: 480px) {
          .pc-img-wrap { height: 220px !important; font-size: 52px !important; }
          .pc-body { padding: 10px !important; }
          .pc-price-row { flex-direction: column; align-items: flex-start; gap: 6px; }
          .pc-prices { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px; }
          .pc-price { font-size: 13px; }
          .pc-old-price { font-size: 11px; margin-left: 0 !important; }
          .pc-add-btn { width: 100%; text-align: center; padding: 12px 10px; font-size: 13px; }
        }
        @media (hover: hover) {
          .product-card:hover {
            transform: translateY(-8px) scale(1.01);
            box-shadow: 0 24px 56px rgba(26,26,26,0.14) !important;
          }
          .product-card:hover .pc-img { transform: scale(1.18); }
          .product-card:hover .pc-overlay { transform: translateY(0); }
          .product-card:hover .pc-zoom-icon { opacity: 1; }
        }
        .pc-img {
          width: 100%; height: 100%; object-fit: cover;
          transition: transform 0.5s cubic-bezier(0.25,0.46,0.45,0.94);
        }
        .pc-overlay {
          position: absolute; bottom: 0; left: 0; right: 0;
          padding: 18px 12px 14px;
          background: linear-gradient(to top, rgba(0,0,0,0.75) 0%, transparent 100%);
          transform: translateY(102%);
          transition: transform 0.3s cubic-bezier(0.16,1,0.3,1);
          display: flex; align-items: center; justify-content: center; gap: 6px;
          pointer-events: none;
        }
        /* El degradado deja pasar el clic a la tarjeta, pero los botones sí
           tienen que recibirlo: sin esto "Añadir" abría la ficha del producto. */
        .pc-overlay button { pointer-events: auto; }
        @media (max-width: 800px) {
          .pc-overlay { display: none !important; }
        }

        /* ── Botones flotantes: barra inferior en laptop y tablet ── */
        @media (max-width: 1380px) {
          .floating-btns {
            position: fixed !important;
            bottom: 0 !important; left: 0 !important; right: 0 !important;
            display: flex !important;
            justify-content: center !important;
            align-items: center !important;
            gap: 28px !important;
            padding: 10px 20px 18px !important;
            background: rgba(255,255,255,0.97) !important;
            backdrop-filter: blur(12px) !important;
            -webkit-backdrop-filter: blur(12px) !important;
            border-top: 1px solid rgba(0,0,0,0.07) !important;
            z-index: 900 !important;
          }
          .floating-btns > a,
          .floating-btns > button {
            position: static !important;
            width: 48px !important;
            height: 48px !important;
            flex-shrink: 0 !important;
          }
        }

        /* ── Laptop (768-1380px): espacio para la barra flotante inferior ── */
        @media (min-width: 768px) and (max-width: 1380px) {
          .main-catalog  { padding-bottom: 90px !important; }
          footer         { padding-bottom: 90px !important; }
        }

        /* ── Laptop: imágenes de tarjeta más altas (tarjetas más anchas) ── */
        @media (min-width: 801px) and (max-width: 1440px) {
          .pc-img-wrap { height: 240px !important; }
        }

        /* ── Laptop: navbar más compacta a 768-1180px ── */
        @media (min-width: 768px) and (max-width: 1180px) {
          .nav-cat-btn { padding: 6px 10px !important; font-size: 13px !important; }
          .nav-search  { padding: 7px 14px !important; }
        }

        /* ── Carousel ── */

        /* ── Toast animación ── */
        @keyframes toastIn {
          from { opacity: 0; transform: translateX(-50%) translateY(16px) scale(0.92); }
          to   { opacity: 1; transform: translateX(-50%) translateY(0)    scale(1);    }
        }

        /* ── Fade-in-up al scroll ── */
        .fade-in-up {
          opacity: 0;
          transform: translateY(22px);
          transition: opacity 0.45s ease, transform 0.45s ease;
        }
        .fade-in-up.visible {
          opacity: 1;
          transform: translateY(0);
        }

        /* ── Ripple en botones ── */
        @keyframes ripple {
          from { transform: scale(0); opacity: 1; }
          to   { transform: scale(3); opacity: 0; }
        }

        /* ── Bottom nav (solo móvil) ── */
        .bottom-nav {
          display: none;
          position: fixed; bottom: 0; left: 0; right: 0; z-index: 900;
          background: rgba(255,255,255,0.97);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border-top: 1px solid rgba(0,0,0,0.07);
          padding: 6px 0 calc(6px + env(safe-area-inset-bottom, 0px));
          justify-content: space-around; align-items: center;
        }
        @media (max-width: 767px) {
          .bottom-nav  { display: flex !important; }
          .floating-btns { display: none !important; }
          footer { padding-bottom: 72px !important; }
        }

        /* ── Shimmer CTA ── */
        .shimmer-cta {
          background: linear-gradient(90deg,#2563EB 25%,#60A5FA 50%,#2563EB 75%);
          background-size: 200% auto;
          animation: shimmer-btn 2.8s linear infinite;
        }

        /* ── Pulse dot ── */
        .pulse-dot { animation: pulse-dot 1.8s ease-in-out infinite; }

        /* ── Cart drawer ── */
        .cart-drawer { animation: slideInRight 0.3s cubic-bezier(0.16,1,0.3,1); }

        /* Evita zoom automático en iOS al enfocar inputs del formulario de entrega */
        .delivery-form input,
        .delivery-form textarea {
          font-size: 16px !important;
        }

        /* ── Laptop: hero más compacto ── */
        @media (min-width: 768px) and (max-width: 1380px) {
          .hero-section  { padding: 20px 24px !important; }
          .catalog-title { font-size: 26px !important; }
        }

        /* ── Header móvil ── */
        @media (max-width: 767px) {
          .nav-logo      { height: 38px !important; max-width: 96px; object-fit: contain; }
          .nav-logo-wrap { height: 38px !important; }
          .login-btn-pill { padding: 8px 10px !important; }

          /* Main catalog padding */
          .main-catalog  { padding: 20px 16px 0 !important; }

          /* Catalog heading */
          .catalog-title { font-size: 22px !important; }
          .catalog-label { display: none !important; }

          /* Hero mobile — stacked layout */
          .hero-section { padding: 20px 16px 24px !important; }
          .hero-inner   { padding: 0 !important; flex-direction: column !important; align-items: flex-start !important; gap: 14px !important; }
          .hero-left    { flex-direction: column !important; align-items: flex-start !important; gap: 10px !important; width: 100% !important; }
          .hero-title   { font-size: 28px !important; white-space: normal !important; line-height: 1.2 !important; }
          .hero-right   { width: 100% !important; flex-direction: row !important; align-items: center !important; justify-content: space-between !important; flex-wrap: nowrap !important; gap: 12px !important; }
          .hero-cta     { padding: 12px 18px !important; font-size: 14px !important; white-space: nowrap !important; }

          /* Banner */
          .promo-banner  { margin: 20px 0 !important; }

          /* Carrusel nav buttons */
          .carousel-nav-btn { width: 44px !important; height: 44px !important; }

          /* Footer links */
          .footer-link   { padding: 8px 6px !important; display: inline-block; }

          /* Ocultar scroll-top en la barra flotante inferior */
          .scroll-top-btn { display: none !important; }
        }

        /* ── Banner mobile — apilar verticalmente ── */
        @media (max-width: 560px) {
          .promo-banner { flex-direction: column !important; align-items: stretch !important; padding: 18px 16px !important; gap: 14px !important; }
          .promo-banner-btn { justify-content: center !important; padding: 12px 16px !important; font-size: 13px !important; border-radius: 14px !important; }
        }

        /* Product card imagen más alta en móvil */
        @media (max-width: 480px) {
          .pc-img-wrap  { height: 190px !important; font-size: 52px !important; }
          .pc-wishlist  { width: 40px !important; height: 40px !important; }
          .pc-add-btn   { font-size: 12px !important; padding: 8px 10px !important; }
          .pc-body      { padding: 12px !important; }
        }

        /* ── Scroll to top: desktop vs móvil ── */
        .scroll-top-btn { bottom: 156px; right: 24px; }
        @media (max-width: 767px) {
          .scroll-top-btn { bottom: 80px !important; right: 14px !important; width: 40px !important; height: 40px !important; }
        }
        @media (min-width: 768px) and (max-width: 1380px) {
          .scroll-top-btn { bottom: 72px !important; right: 50% !important; transform: translateX(50%) !important; }
          .scroll-top-btn:hover { transform: translateX(50%) scale(1.12) !important; }
        }

        /* ── Cart items y footer compacto en móvil ── */
        @media (max-width: 767px) {
          .cart-footer        { padding: 8px 14px 64px !important; gap: 4px !important; }
          .cart-ship-bar      { margin-bottom: 4px !important; }
          .cart-ship-text     { font-size: 10.5px !important; margin-bottom: 2px !important; }
          .cart-ship-progress { height: 4px !important; }
          .cart-coupon-wrap   { margin-top: 2px !important; }
          .cart-coupon-input  { padding: 8px 10px !important; font-size: 15px !important; }
          .cart-coupon-btn    { padding: 8px 12px !important; font-size: 12px !important; }
          .cart-breakdown     { gap: 2px !important; }
          .cart-price-row span { font-size: 11.5px !important; }
          .cart-total-row     { padding-top: 5px !important; }
          .cart-total-price   { font-size: 16px !important; }
          .cart-total-label   { font-size: 13px !important; }
          .cart-checkout-btn  { padding: 13px !important; font-size: 14px !important; margin-top: 2px !important; }
          .cart-continue-btn  { padding: 9px !important; font-size: 12px !important; }
          .cart-security-text { display: none !important; }
          .cart-item          { padding: 10px !important; gap: 10px !important; }
          .cart-item-img      { width: 60px !important; height: 60px !important; }
          .cart-item-name     { font-size: 13px !important; }
        }

        /* ── Cart pill — solo móvil ── */
        .cart-pill-mobile { display: none !important; }
        @media (max-width: 767px) {
          .cart-pill-mobile { display: flex !important; }
        }

        /* ── Category pill hover ── */
        .cat-pill { transition: all 0.2s cubic-bezier(0.34,1.56,0.64,1); }
        .cat-pill:hover { transform: scale(1.05); }

        /* ── Category scroll (móvil) — ocultar scrollbar ── */
        .cat-scroll { -ms-overflow-style: none; scrollbar-width: none; }
        .cat-scroll::-webkit-scrollbar { display: none; }

        /* ── Vista toggle — ocultar en móvil ── */
        @media (max-width: 767px) {
          .view-toggle-wrap { display: none !important; }
        }

        /* ── Stat card ── */
        .stat-card {
          transition: transform 0.22s ease, box-shadow 0.22s ease;
        }
        .stat-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 12px 32px rgba(37,99,235,0.15) !important;
        }

        /* ── Responsive modal ── */
        @media (max-width: 640px) {
          .modal-inner   { flex-direction: column !important; }
          .modal-gallery { border-radius: 24px 24px 0 0 !important; flex: unset !important; }
        }
      `}</style>

      {/* Aviso de edad del Sex Shop: tapa toda la sección hasta confirmar. */}
      {esAdultos && edadOk !== true && (
        <div style={{ position: "fixed", inset: 0, zIndex: 5000, background: "#0F0F14", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}>
          {edadOk === false && (
            <div style={{ width: "100%", maxWidth: "380px", textAlign: "center", color: "#fff" }}>
              <div style={{ width: "64px", height: "64px", borderRadius: "50%", background: "rgba(249,168,212,0.12)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 18px" }}>
                <Lock size={28} color="#F9A8D4" />
              </div>
              <h2 style={{ fontFamily: F_DISPLAY, fontSize: "24px", fontWeight: 800, margin: "0 0 10px" }}>Solo para mayores de 18</h2>
              <p style={{ fontFamily: F_UI, fontSize: "14px", color: "#CBD5E1", lineHeight: 1.6, margin: "0 0 24px" }}>
                Esta sección tiene productos para adultos. Para entrar, confirma que eres mayor de edad.
              </p>
              <button
                onClick={() => { try { sessionStorage.setItem("sk_18", "1"); } catch {} setEdadOk(true); }}
                style={{ width: "100%", padding: "14px", borderRadius: "28px", border: "none", background: "linear-gradient(135deg, #BE123C, #881337)", color: "#fff", fontFamily: F_UI, fontSize: "15px", fontWeight: 700, cursor: "pointer", marginBottom: "10px" }}
              >
                Soy mayor de 18 · Entrar
              </button>
              <Link
                href="/"
                style={{ display: "block", padding: "12px", borderRadius: "28px", border: "1.5px solid rgba(255,255,255,0.25)", color: "#E2E8F0", fontFamily: F_UI, fontSize: "14px", fontWeight: 600, textDecoration: "none" }}
              >
                Salir
              </Link>
            </div>
          )}
        </div>
      )}

      <div className={darkMode ? "dark" : ""} style={{ minHeight: "100vh", background: "#FAF7F4" }}>
        {/* Toast de categoría activa */}
        {categoryToast && (
          <div style={{ position: "fixed", top: "72px", left: "50%", transform: "translateX(-50%)", zIndex: 1400, background: "rgba(15,23,42,0.88)", color: "#fff", padding: "7px 18px", borderRadius: "24px", fontFamily: F_UI, fontSize: "13px", fontWeight: 700, pointerEvents: "none", animation: "toastIn 0.2s ease", whiteSpace: "nowrap", backdropFilter: "blur(6px)" }}>
            {categoryToast}
          </div>
        )}

        {/* Recordatorio carrito abandonado */}
        {cartReminder && (
          <div style={{ position: "fixed", bottom: "88px", left: "12px", right: "12px", zIndex: 1300, background: "#1A1A1A", color: "#fff", borderRadius: "18px", padding: "14px 18px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "0 8px 32px rgba(0,0,0,0.28)", animation: "slideUp 0.3s ease" }}>
            <span style={{ fontSize: "24px" }}>🛒</span>
            <div style={{ flex: 1 }}>
              <p style={{ fontFamily: F_UI, fontSize: "13px", fontWeight: 700, margin: 0 }}>Tienes {cartCount} {cartCount === 1 ? "producto" : "productos"} en el carrito</p>
              <p style={{ fontFamily: F_UI, fontSize: "11px", color: "#9B948E", margin: "2px 0 0" }}>¡No olvides completar tu pedido!</p>
            </div>
            <button onClick={() => { setShowCart(true); setCartReminder(false); }} style={{ background: CORAL, border: "none", borderRadius: "12px", padding: "8px 14px", fontFamily: F_UI, fontSize: "12px", fontWeight: 700, color: "#fff", cursor: "pointer", flexShrink: 0 }}>Ver →</button>
          </div>
        )}

        {/* Progress bar de carga */}
        {loadingProducts && (
          <div style={{ position: "fixed", top: 0, left: 0, right: 0, height: "3px", zIndex: 2100, background: "#E2E8F0" }}>
            <div style={{ height: "100%", background: `linear-gradient(90deg, ${CORAL}, #60A5FA)`, animation: "progressBar 3s ease forwards", borderRadius: "0 3px 3px 0" }} />
          </div>
        )}
        <Navbar
          cartCount={cartCount}
          cartBounce={cartBounce}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
          activeCategory={activeCategory}
          setActiveCategory={esAdultos ? () => { window.location.href = "/"; } : handleNavCategorySelect}
          user={user}
          isAdmin={!!user && ADMIN_EMAILS.has(user.email)}
          onLogin={handleLogin}
          onLogout={handleLogout}
          onPublish={() => setShowPublish(true)}
          onUncategorized={() => setShowUncategorized(true)}
          onCouponManager={() => setShowCouponManager(true)}
          onOrders={() => setShowOrders(true)}
          onCartOpen={() => setShowCart(true)}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onOpenMobileSearch={() => setShowMobileSearch(true)}
          products={zonaProducts}
          esAdultos={esAdultos}
          onSelectProduct={p => { setSelectedProduct(p); setSearchQuery(""); }}
        />

        <LoginModal isOpen={showLoginModal} onClose={() => setShowLoginModal(false)} />

        {showCart && (
          <CartDrawer
            cart={cart}
            onClose={() => setShowCart(false)}
            onRemove={handleRemoveFromCart}
            onUpdateQty={handleUpdateQty}
            onClearCart={() => setCart([])}
            user={user}
            coupons={dbCoupons}
            quickBuyProduct={quickBuyProduct}
            onClearQuickBuy={() => setQuickBuyProduct(null)}
          />
        )}

        {selectedProduct && (
          <ProductModal
            product={selectedProduct}
            wishlisted={wishlist.includes(selectedProduct.id)}
            onWishlist={toggleWishlist}
            onAddToCart={handleAddToCart}
            onClose={() => setSelectedProduct(null)}
            user={user}
            onDelete={handleDeleteProduct}
            onEdit={setEditingProduct}
            onToggleActive={handleToggleActive}
            onBuyNow={(product, metodo = "entrega") => {
              setQuickBuyProduct({ ...product, metodoPago: metodo });
              setShowCart(true);
            }}
          />
        )}

        {showPublish && (
          <PublishModal
            user={user}
            defaultCategory={esAdultos ? ADULT_CAT.id : "hogar"}
            onClose={() => setShowPublish(false)}
            onPublished={() => setTimeout(fetchProducts, 800)}
          />
        )}

        {showUncategorized && (
          <UncategorizedPanel
            onClose={() => setShowUncategorized(false)}
            onCategoryChanged={fetchProducts}
          />
        )}

        {showCouponManager && (
          <CouponManager
            coupons={dbCoupons}
            onClose={() => setShowCouponManager(false)}
            onChanged={fetchCoupons}
          />
        )}

        {isAdmin && <AdminStatsBar dbProducts={dbProducts} onOrders={() => setShowOrders(true)} />}

        {editingProduct && (
          <EditModal
            product={editingProduct}
            user={user}
            onClose={() => setEditingProduct(null)}
            onSaved={() => { fetchProducts(); setEditingProduct(null); }}
          />
        )}

        {esAdultos ? (
          <SexShopHero />
        ) : (
          <>
            <Hero onShop={() => document.getElementById("productos")?.scrollIntoView({ behavior: "smooth" })} stats={heroStats} />

            <ProductCarousel
              products={dbProducts.filter(p => p.is_active !== false && !esDeAdultos(p)).map(p => ({ id: p.id, name: p.name, badge: p.badge, images: p.images ?? [], color: null, emoji: p.emoji }))}
              onSelect={p => setSelectedProduct(displayProducts.find(dp => dp.id === p.id) ?? p)}
            />
          </>
        )}

        {/* Banner sin conexión */}
        {!isOnline && (
          <div style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 900, background: "#1A1A1A", color: "#fff", padding: "8px 16px", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 600 }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="1" y1="1" x2="23" y2="23"/><path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55M5 12.55a10.94 10.94 0 0 1 5.17-2.39M10.71 5.05A16 16 0 0 1 22.56 9M1.42 9a15.91 15.91 0 0 1 4.7-2.88M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"/></svg>
            Sin conexión — algunos productos podrían no cargar
          </div>
        )}

        {/* Indicador pull-to-refresh */}
        {(pullY > 0 || isRefreshing) && (
          <div style={{
            position: "fixed", top: "72px", left: "50%", transform: `translateX(-50%) translateY(${isRefreshing ? 0 : pullY - 44}px)`,
            zIndex: 800, background: "#fff", borderRadius: "50%",
            width: "40px", height: "40px", display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 4px 16px rgba(0,0,0,0.15)",
            transition: isRefreshing ? "none" : "transform 0.1s linear",
          }}>
            {isRefreshing ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={CORAL} strokeWidth="2.5" strokeLinecap="round" style={{ animation: "spin 0.8s linear infinite" }}>
                <path d="M21 12a9 9 0 1 1-9-9"/>
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={pullY > 52 ? CORAL : "#9B948E"} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: `rotate(${Math.min(pullY * 2.5, 180)}deg)`, transition: "stroke 0.15s" }}>
                <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-4.5"/>
              </svg>
            )}
          </div>
        )}

        <main
          className="main-catalog"
          style={{ width: "100%", maxWidth: "1600px", margin: "0 auto", padding: "32px 32px 0", boxSizing: "border-box" }}
          onTouchStart={e => { if (window.scrollY === 0) pullStart.current = e.touches[0].clientY; }}
          onTouchMove={e => {
            if (pullStart.current === null || window.scrollY > 0 || isRefreshing) return;
            const dy = e.touches[0].clientY - pullStart.current;
            if (dy > 0) setPullY(Math.min(dy * 0.45, 72));
          }}
          onTouchEnd={async () => {
            if (pullY > 52) {
              if (navigator.vibrate) navigator.vibrate(40);
              setIsRefreshing(true);
              await fetchProducts();
              setIsRefreshing(false);
            }
            setPullY(0);
            pullStart.current = null;
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", marginBottom: "20px" }}>
            <div>
              <p className="catalog-label" style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", color: "#9B948E", fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "4px" }}>
                {searchQuery.trim() ? "Búsqueda" : "Catálogo"}
              </p>
              <h2 className="catalog-title" style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "30px", fontWeight: 800, color: "#1A1A1A", letterSpacing: "-0.5px" }}>
                {searchQuery.trim()
                  ? <>Resultados para <span style={{ color: CORAL }}>&ldquo;{searchQuery.trim()}&rdquo;</span></>
                  : activeCategory === "ofertas"   ? <><span style={{ color: CORAL }}>🔥</span> Ofertas especiales</>
                  : activeCategory === "inactivos" ? <><span style={{ color: "#EA580C" }}>⏸</span> Productos inactivos</>
                  : esAdultos ? "Sex Shop"
                  : activeCategory === "all" ? "Todos los productos" : ALL_CATEGORIES.find(c => c.id === activeCategory)?.label
                }
              </h2>
            </div>
            <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#9B948E" }}>
              {sortedProducts.length} {sortedProducts.length === 1 ? "producto" : "productos"}
            </span>
          </div>

          <div id="productos" style={{ marginBottom: "32px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
            {!esAdultos && (
              <CategoryPills
                active={activeCategory}
                onChange={handleCategoryChange}
                isAdmin={isAdmin}
                showSexShop
                counts={zonaProducts.filter(p => p.is_active !== false).reduce((acc, p) => {
                  if (p.category) acc[p.category] = (acc[p.category] || 0) + 1;
                  acc["all"] = (acc["all"] || 0) + 1;
                  return acc;
                }, {})}
              />
            )}
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0, flexWrap: "wrap" }}>
              {/* Filtro de precio — solo desktop */}
              <div className="hidden md:flex" style={{ alignItems: "center", gap: "6px", background: "#F5F0EA", border: "1.5px solid #EDE8E2", borderRadius: "20px", padding: "5px 12px" }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#9B948E" strokeWidth="2.2" strokeLinecap="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                <input
                  type="number"
                  placeholder="Mín"
                  value={priceMin}
                  onChange={e => setPriceMin(e.target.value)}
                  style={{ width: "56px", border: "none", background: "transparent", outline: "none", fontFamily: F_UI, fontSize: "12px", color: "#1A1A1A", appearance: "textfield" }}
                />
                <span style={{ color: "#C0B8B0", fontSize: "11px" }}>—</span>
                <input
                  type="number"
                  placeholder="Máx"
                  value={priceMax}
                  onChange={e => setPriceMax(e.target.value)}
                  style={{ width: "56px", border: "none", background: "transparent", outline: "none", fontFamily: F_UI, fontSize: "12px", color: "#1A1A1A", appearance: "textfield" }}
                />
                {(priceMin || priceMax) && (
                  <button onClick={() => { setPriceMin(""); setPriceMax(""); }} style={{ background: "none", border: "none", cursor: "pointer", padding: "0 2px", display: "flex", alignItems: "center" }}>
                    <X size={11} color="#9B948E" />
                  </button>
                )}
              </div>

              {/* Toggle vista grilla/lista — solo desktop */}
              <div className="view-toggle-wrap" style={{ display: "flex", background: "#F5F0EA", border: "1.5px solid #EDE8E2", borderRadius: "20px", overflow: "hidden" }}>
                <button
                  onClick={() => setViewMode("grid")}
                  title="Vista grilla"
                  style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "7px 12px", border: "none", cursor: "pointer", background: viewMode === "grid" ? CORAL : "transparent", color: viewMode === "grid" ? "#fff" : "#9B948E", transition: "all 0.18s ease" }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
                </button>
                <button
                  onClick={() => setViewMode("list")}
                  title="Vista lista"
                  style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "7px 12px", border: "none", cursor: "pointer", background: viewMode === "list" ? CORAL : "transparent", color: viewMode === "list" ? "#fff" : "#9B948E", transition: "all 0.18s ease" }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
                </button>
              </div>

              {/* Densidad de columnas — solo desktop, solo en vista grid */}
              {viewMode === "grid" && (
                <div className="hidden md:flex" style={{ alignItems: "center", background: "#F5F0EA", border: "1.5px solid #EDE8E2", borderRadius: "20px", overflow: "hidden" }}>
                  {[3,4,5].map(n => (
                    <button
                      key={n}
                      onClick={() => setGridCols(n)}
                      title={`${n} columnas`}
                      style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "7px 11px", border: "none", cursor: "pointer", background: gridCols === n ? CORAL : "transparent", color: gridCols === n ? "#fff" : "#9B948E", transition: "all 0.18s ease", fontFamily: F_UI, fontSize: "11px", fontWeight: 700, minWidth: "34px" }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              )}

              <button
                onClick={() => setShowSortSheet(true)}
                style={{
                  display: "flex", alignItems: "center", gap: "6px",
                  background: "#F5F0EA", border: "1.5px solid #EDE8E2", borderRadius: "20px",
                  padding: "8px 14px", fontFamily: "var(--font-roboto), sans-serif",
                  fontSize: "13px", color: "#4A4A4A", cursor: "pointer",
                }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="6" y1="12" x2="18" y2="12"/><line x1="9" y1="18" x2="15" y2="18"/></svg>
                {{ newest: "Más recientes", price_asc: "Menor precio", price_desc: "Mayor precio" }[sortBy]}
                <ChevronDown size={12} color="#9B948E" />
              </button>

              {/* Filtro precio — solo móvil */}
              <button
                onClick={() => { setSheetPriceMin(priceMin); setSheetPriceMax(priceMax); setShowPriceSheet(true); }}
                className="flex md:hidden"
                style={{ alignItems: "center", gap: "5px", background: (priceMin || priceMax) ? CORAL : "#F5F0EA", border: `1.5px solid ${(priceMin || priceMax) ? CORAL : "#EDE8E2"}`, borderRadius: "20px", padding: "8px 14px", fontFamily: F_UI, fontSize: "13px", color: (priceMin || priceMax) ? "#fff" : "#4A4A4A", cursor: "pointer" }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                Precio{(priceMin || priceMax) ? " ✓" : ""}
              </button>

              {/* Multi-select admin */}
              {isAdmin && (
                <button
                  onClick={() => { setMultiSelectMode(v => !v); setSelectedIds([]); }}
                  title="Selección múltiple"
                  style={{ display: "flex", alignItems: "center", gap: "5px", background: multiSelectMode ? "#FFF3E0" : "#F5F0EA", border: `1.5px solid ${multiSelectMode ? "#FFCC80" : "#EDE8E2"}`, borderRadius: "20px", padding: "8px 12px", fontFamily: F_UI, fontSize: "13px", color: multiSelectMode ? "#E65100" : "#4A4A4A", cursor: "pointer", fontWeight: multiSelectMode ? 700 : 400 }}
                >
                  {multiSelectMode ? <Check size={13} /> : <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>}
                  {multiSelectMode ? `${selectedIds.length} sel.` : "Seleccionar"}
                </button>
              )}

              {/* Toggle dark mode */}
              <button
                onClick={() => setDarkMode(v => !v)}
                title={darkMode ? "Modo claro" : "Modo oscuro"}
                style={{ display: "flex", alignItems: "center", justifyContent: "center", background: darkMode ? "#1E293B" : "#F5F0EA", border: `1.5px solid ${darkMode ? "#334155" : "#EDE8E2"}`, borderRadius: "50%", width: "34px", height: "34px", cursor: "pointer", color: darkMode ? "#F59E0B" : "#9B948E", flexShrink: 0, transition: "all 0.2s" }}
              >
                {darkMode
                  ? <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
                  : <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>
                }
              </button>

              {/* Atajos de teclado — solo desktop */}
              <button
                onClick={() => setShowShortcuts(true)}
                title="Ver atajos de teclado (?)"
                className="hidden md:flex"
                style={{ alignItems: "center", justifyContent: "center", background: "#F5F0EA", border: "1.5px solid #EDE8E2", borderRadius: "50%", width: "34px", height: "34px", cursor: "pointer", color: "#9B948E", flexShrink: 0, transition: "background 0.15s" }}
                onMouseEnter={e => e.currentTarget.style.background = "#EDE8E2"}
                onMouseLeave={e => e.currentTarget.style.background = "#F5F0EA"}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              </button>
            </div>
          </div>

          {/* Bottom sheet — Ordenar */}
          {showSortSheet && (
            <>
              <div onClick={() => setShowSortSheet(false)} style={{ position: "fixed", inset: 0, zIndex: 960, background: "rgba(0,0,0,0.4)", backdropFilter: "blur(2px)" }} />
              <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 961, background: "#fff", borderRadius: "20px 20px 0 0", padding: "8px 0 32px", boxShadow: "0 -8px 32px rgba(0,0,0,0.15)", animation: "slideUp 0.22s ease" }}>
                <div style={{ width: "36px", height: "4px", borderRadius: "2px", background: "#D0C8BF", margin: "0 auto 16px" }} />
                <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", fontWeight: 700, color: "#9B948E", textTransform: "uppercase", letterSpacing: "0.8px", padding: "0 20px 8px", margin: 0 }}>Ordenar por</p>
                {[
                  { id: "newest",     label: "Más recientes",        icon: "🕐" },
                  { id: "price_asc",  label: "Precio: menor a mayor", icon: "↑" },
                  { id: "price_desc", label: "Precio: mayor a menor", icon: "↓" },
                ].map(opt => (
                  <button
                    key={opt.id}
                    onClick={() => { setSortBy(opt.id); setShowSortSheet(false); }}
                    style={{
                      width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
                      padding: "14px 20px", background: "none", border: "none", cursor: "pointer",
                      fontFamily: "var(--font-roboto), sans-serif", fontSize: "15px",
                      color: sortBy === opt.id ? CORAL : "#1A1A1A",
                      fontWeight: sortBy === opt.id ? 700 : 400,
                      borderBottom: "1px solid #F5F0EA",
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <span style={{ width: "20px", textAlign: "center" }}>{opt.icon}</span>
                      {opt.label}
                    </span>
                    {sortBy === opt.id && <Check size={16} color={CORAL} />}
                  </button>
                ))}
              </div>
            </>
          )}

          <div
            className={viewMode === "grid" ? `grid-cols-${gridCols}` : ""}
            style={{ transition: "opacity 0.15s ease", opacity: gridFading ? 0 : 1 }}
            onTouchStart={(e) => { catSwipeStartX.current = e.touches[0].clientX; catSwipeStartY.current = e.touches[0].clientY; }}
            onTouchEnd={(e) => {
              if (catSwipeStartX.current === null) return;
              const dx = e.changedTouches[0].clientX - catSwipeStartX.current;
              const dy = Math.abs(e.changedTouches[0].clientY - catSwipeStartY.current);
              catSwipeStartX.current = null;
              if (esAdultos || Math.abs(dx) < 70 || dy > 55) return;
              const currentIdx = ALL_CATEGORIES.findIndex(c => c.id === activeCategory);
              if (dx < 0 && currentIdx < ALL_CATEGORIES.length - 1) handleCategoryChange(ALL_CATEGORIES[currentIdx + 1].id);
              else if (dx > 0 && currentIdx > 0) handleCategoryChange(ALL_CATEGORIES[currentIdx - 1].id);
            }}
          >
          {loadingProducts ? (
            <div className="grid-products">
              {Array.from({ length: 8 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : productsError && dbProducts.length === 0 ? (
            <ProductsLoadError onRetry={() => { setLoadingProducts(true); fetchProducts(); }} />
          ) : sortedProducts.length === 0 ? (
            <EmptyState category={esAdultos ? ADULT_CAT.id : activeCategory} searchQuery={searchQuery} />
          ) : viewMode === "list" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {sortedProducts.slice(0, visibleCount).map((product, idx) => (
                <div key={product.id} className="fade-in-up" style={{ transitionDelay: `${Math.min(idx % 8 * 0.04, 0.24)}s` }}>
                  <ProductListRow
                    product={product}
                    onAddToCart={handleAddToCart}
                    wishlisted={wishlist.includes(product.id)}
                    onWishlist={toggleWishlist}
                    onSelect={setSelectedProduct}
                  />
                </div>
              ))}
              {visibleCount < sortedProducts.length && (
                <div ref={loadMoreRef} style={{ display: "flex", justifyContent: "center", padding: "16px" }}>
                  <div className="skeleton" style={{ width: "120px", height: "20px", borderRadius: "10px" }} />
                </div>
              )}
            </div>
          ) : (
            <div className="grid-products">
              {sortedProducts.slice(0, visibleCount).map((product, idx) => (
                <div
                  key={product.id}
                  className="fade-in-up"
                  style={{ transitionDelay: `${Math.min(idx % 8 * 0.06, 0.36)}s`, borderRadius: "20px", outline: focusedCardIdx === idx ? `2.5px solid ${CORAL}` : "none", outlineOffset: "2px" }}
                >
                  <ProductCard
                    product={product}
                    onAddToCart={handleAddToCart}
                    wishlisted={wishlist.includes(product.id)}
                    onWishlist={toggleWishlist}
                    onSelect={(p) => { setSelectedProduct(p); setFocusedCardIdx(-1); }}
                    user={user}
                    onDelete={handleDeleteProduct}
                    onEdit={setEditingProduct}
                    onContextMenu={isAdmin ? (e, p) => setContextMenu({ x: e.clientX, y: e.clientY, product: p }) : undefined}
                    multiSelectMode={multiSelectMode && isAdmin}
                    isSelected={selectedIds.includes(product.id)}
                    onToggleSelect={(id) => setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])}
                    onQuickSave={isAdmin ? handleQuickSave : undefined}
                  />
                </div>
              ))}
            </div>
          )}
          {viewMode === "grid" && visibleCount < sortedProducts.length && (
            <div ref={loadMoreRef} style={{ display: "flex", justifyContent: "center", padding: "20px 0 4px" }}>
              <div className="skeleton" style={{ width: "140px", height: "18px", borderRadius: "10px" }} />
            </div>
          )}
          {!loadingProducts && sortedProducts.length > 0 && (
            <p style={{ textAlign: "center", padding: "10px 0 2px", fontFamily: F_UI, fontSize: "12px", color: "#C0B8B0" }}>
              Viendo {Math.min(visibleCount, sortedProducts.length)} de {sortedProducts.length} {sortedProducts.length === 1 ? "producto" : "productos"}
            </p>
          )}
          </div>

          {!esAdultos && (
            <Banner onOferta={() => {
              handleCategoryChange("ofertas");
              setTimeout(() => document.getElementById("productos")?.scrollIntoView({ behavior: "smooth" }), 170);
            }} />
          )}
        </main>

        {/* Vistos recientemente */}
        {(() => {
          try {
            const ids = JSON.parse(localStorage.getItem("sk_rv") || "[]");
            const items = ids.map(id => zonaProducts.find(p => p.id === id)).filter(Boolean).slice(0, 6);
            if (items.length < 2) return null;
            return (
              <div style={{ width: "100%", maxWidth: "1600px", margin: "0 auto", padding: "0 32px 0", boxSizing: "border-box" }}>
                <div style={{ borderTop: "1px solid #EDE8E2", paddingTop: "32px", paddingBottom: "8px" }}>
                  <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", color: "#9B948E", fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "12px" }}>
                    Vistos recientemente
                  </p>
                  <div style={{ display: "flex", gap: "12px", overflowX: "auto", paddingBottom: "12px" }} className="cat-scroll">
                    {items.map(p => (
                      <div
                        key={p.id}
                        onClick={() => setSelectedProduct(p)}
                        style={{ flexShrink: 0, width: "120px", cursor: "pointer", borderRadius: "14px", overflow: "hidden", background: "#fff", border: "1px solid #EDE8E2", transition: "box-shadow 0.2s, transform 0.2s" }}
                        onMouseEnter={e => { e.currentTarget.style.boxShadow = "0 8px 24px rgba(0,0,0,0.10)"; e.currentTarget.style.transform = "translateY(-3px)"; }}
                        onMouseLeave={e => { e.currentTarget.style.boxShadow = "none"; e.currentTarget.style.transform = "none"; }}
                      >
                        <div style={{ height: "90px", background: "#F5F0EA", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                          {p.images?.length > 0
                            ? <img {...foto(p.images[0], 160)} alt={p.name} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "contain", padding: "6px", boxSizing: "border-box" }} />
                            : <span style={{ fontSize: "36px" }}>{p.emoji}</span>
                          }
                        </div>
                        <div style={{ padding: "8px" }}>
                          <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", fontWeight: 600, color: "#1A1A1A", margin: "0 0 3px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</p>
                          <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "11px", fontWeight: 800, color: CORAL, margin: 0 }}>{fmt(p.price)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          } catch { return null; }
        })()}

        <Footer>
          <AnnouncementBar />
        </Footer>

        {/* Pill flotante del carrito — solo móvil, cuando hay productos */}
        {cartCount > 0 && !showCart && (
          <button
            className="cart-pill-mobile"
            onClick={() => setShowCart(true)}
            style={{
              position: "fixed", bottom: "70px", left: "50%", transform: "translateX(-50%)",
              zIndex: 850,
              background: CORAL, color: "#fff",
              border: "none", borderRadius: "28px",
              padding: "11px 20px",
              display: "flex", alignItems: "center", gap: "10px",
              boxShadow: "0 6px 24px rgba(37,99,235,0.45)",
              fontFamily: "var(--font-roboto), sans-serif", fontSize: "13.5px", fontWeight: 700,
              cursor: "pointer", whiteSpace: "nowrap",
              animation: "toastIn 0.35s cubic-bezier(0.34,1.56,0.64,1)",
            }}
          >
            <ShoppingBag size={16} strokeWidth={2.5} />
            {cartCount} {cartCount === 1 ? "producto" : "productos"} · {fmt(cart.reduce((s, i) => s + i.price * i.quantity, 0))}
            <span style={{ opacity: 0.7, fontSize: "12px" }}>→</span>
          </button>
        )}

        {/* Toast "Añadido al carrito" */}
        {cartToast && (
          <div
            onClick={() => setShowCart(true)}
            style={{
              position: "fixed", bottom: "76px", left: "50%", transform: "translateX(-50%)",
              zIndex: 1500, background: "#1A1A1A", color: "#fff",
              padding: "11px 18px", borderRadius: "28px",
              display: "flex", alignItems: "center", gap: "10px",
              boxShadow: "0 8px 32px rgba(0,0,0,0.25)",
              animation: "toastIn 0.3s cubic-bezier(0.34,1.56,0.64,1)",
              fontFamily: "var(--font-roboto), sans-serif", fontSize: "13.5px", fontWeight: 600,
              whiteSpace: "nowrap", maxWidth: "calc(100vw - 40px)", pointerEvents: "auto", cursor: "pointer",
            }}
          >
            <div style={{ width: "20px", height: "20px", borderRadius: "50%", background: "#16A34A", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <Check size={12} color="#fff" strokeWidth={3} />
            </div>
            <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
              {cartToast.length > 30 ? cartToast.slice(0, 30) + "…" : cartToast} · añadido
            </span>
            <span style={{ background: "rgba(255,255,255,0.15)", borderRadius: "16px", padding: "3px 10px", fontSize: "12px", fontWeight: 700, flexShrink: 0 }}>
              Ver carrito →
            </span>
          </div>
        )}

        {/* Búsqueda full-screen — solo móvil */}
        {showMobileSearch && (
          <>
            <div
              onClick={() => setShowMobileSearch(false)}
              style={{ position: "fixed", inset: 0, zIndex: 950, background: "rgba(0,0,0,0.55)", backdropFilter: "blur(3px)" }}
            />
            <div style={{
              position: "fixed", top: 0, left: 0, right: 0, zIndex: 951,
              background: "#fff", borderRadius: "0 0 20px 20px",
              boxShadow: "0 8px 32px rgba(0,0,0,0.18)",
              padding: "16px 16px 12px",
              maxHeight: "80vh", display: "flex", flexDirection: "column",
            }}>
              {/* Barra de búsqueda */}
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px" }}>
                <div style={{ flex: 1, display: "flex", alignItems: "center", gap: "8px", background: "#F0F4FF", borderRadius: "24px", padding: "10px 14px", border: `1.5px solid ${searchQuery ? CORAL : "#E2E8F0"}` }}>
                  <Search size={16} color={searchQuery ? CORAL : "#9B948E"} style={{ flexShrink: 0 }} />
                  <input
                    autoFocus
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    onKeyDown={e => e.key === "Escape" && setShowMobileSearch(false)}
                    placeholder="Buscar productos..."
                    autoComplete="off"
                    style={{ flex: 1, border: "none", background: "transparent", outline: "none", fontFamily: "var(--font-roboto), sans-serif", fontSize: "16px", color: "#1A1A1A" }}
                  />
                  {searchQuery && (
                    <button onClick={() => setSearchQuery("")} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex" }}>
                      <X size={14} color="#9B948E" />
                    </button>
                  )}
                </div>
                <button
                  onClick={handleVoiceSearch}
                  title="Buscar por voz"
                  style={{ background: isListening ? CORAL : "#F0F4FF", border: `1.5px solid ${isListening ? CORAL : "#E2E8F0"}`, borderRadius: "50%", width: "42px", height: "42px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0, transition: "all 0.2s", animation: isListening ? "pulse-dot 1s ease infinite" : "none" }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={isListening ? "#fff" : CORAL} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                    <line x1="12" y1="19" x2="12" y2="23"/>
                    <line x1="8" y1="23" x2="16" y2="23"/>
                  </svg>
                </button>
                <button
                  onClick={() => setShowMobileSearch(false)}
                  style={{ background: "none", border: "none", cursor: "pointer", fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", fontWeight: 600, color: CORAL, padding: "4px 6px", flexShrink: 0 }}
                >
                  Cancelar
                </button>
              </div>

              {/* Resultados */}
              <div style={{ overflowY: "auto", WebkitOverflowScrolling: "touch", display: "flex", flexDirection: "column", gap: "2px" }}>
                {searchQuery.trim() === "" ? (
                  <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#9B948E", textAlign: "center", padding: "24px 0" }}>
                    Escribe para buscar productos
                  </p>
                ) : (() => {
                  const q = searchQuery.toLowerCase();
                  const results = zonaProducts.filter(p => p.is_active !== false && (p.name?.toLowerCase().includes(q) || p.category?.toLowerCase().includes(q)));
                  if (results.length === 0) return (
                    <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "13px", color: "#9B948E", textAlign: "center", padding: "24px 0" }}>
                      Sin resultados para &ldquo;{searchQuery}&rdquo;
                    </p>
                  );
                  return results.slice(0, 12).map(p => (
                    <button
                      key={p.id}
                      onClick={() => { setSelectedProduct(p); setShowMobileSearch(false); }}
                      style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 8px", background: "none", border: "none", cursor: "pointer", borderRadius: "12px", textAlign: "left", transition: "background 0.12s" }}
                      onTouchStart={e => e.currentTarget.style.background = "#F0F4FF"}
                      onTouchEnd={e => e.currentTarget.style.background = "none"}
                    >
                      <div style={{ width: "48px", height: "48px", borderRadius: "10px", background: p.color || "#F5F0EA", overflow: "hidden", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "24px" }}>
                        {p.images?.[0] ? (
                          <img {...foto(p.images[0], 64)} alt={p.name} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : p.emoji}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "14px", fontWeight: 600, color: "#1A1A1A", margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</p>
                        <p style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "12px", color: "#9B948E", margin: "2px 0 0" }}>{new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(p.price)}</p>
                      </div>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#C0B8B0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                    </button>
                  ));
                })()}
              </div>
            </div>
          </>
        )}

        {/* Historial de pedidos */}
        {showOrders && <OrderHistory onClose={() => setShowOrders(false)} />}

        {/* Bottom sheet — Filtro de precio (móvil) */}
        {showPriceSheet && (
          <>
            <div onClick={() => setShowPriceSheet(false)} style={{ position: "fixed", inset: 0, zIndex: 960, background: "rgba(0,0,0,0.4)", backdropFilter: "blur(2px)" }} />
            <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 961, background: "#fff", borderRadius: "20px 20px 0 0", padding: "8px 0 32px", boxShadow: "0 -8px 32px rgba(0,0,0,0.15)", animation: "slideUp 0.22s ease" }}>
              <div style={{ width: "36px", height: "4px", borderRadius: "2px", background: "#D0C8BF", margin: "0 auto 16px" }} />
              <p style={{ fontFamily: F_UI, fontSize: "13px", fontWeight: 700, color: "#9B948E", textTransform: "uppercase", letterSpacing: "0.8px", padding: "0 20px 12px", margin: 0 }}>Filtrar por precio</p>
              <div style={{ display: "flex", gap: "12px", padding: "0 20px 16px" }}>
                <div style={{ flex: 1 }}>
                  <label style={{ fontFamily: F_UI, fontSize: "11px", fontWeight: 700, color: "#9B948E", textTransform: "uppercase", display: "block", marginBottom: "6px" }}>Mínimo (COP)</label>
                  <input type="number" placeholder="0" value={sheetPriceMin} onChange={e => setSheetPriceMin(e.target.value)} style={{ width: "100%", padding: "12px 14px", border: "1.5px solid #E0D8CC", borderRadius: "12px", fontFamily: F_UI, fontSize: "16px", outline: "none", boxSizing: "border-box" }} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontFamily: F_UI, fontSize: "11px", fontWeight: 700, color: "#9B948E", textTransform: "uppercase", display: "block", marginBottom: "6px" }}>Máximo (COP)</label>
                  <input type="number" placeholder="Sin límite" value={sheetPriceMax} onChange={e => setSheetPriceMax(e.target.value)} style={{ width: "100%", padding: "12px 14px", border: "1.5px solid #E0D8CC", borderRadius: "12px", fontFamily: F_UI, fontSize: "16px", outline: "none", boxSizing: "border-box" }} />
                </div>
              </div>
              <div style={{ display: "flex", gap: "10px", padding: "0 20px" }}>
                <button onClick={() => { setPriceMin(""); setPriceMax(""); setShowPriceSheet(false); }} style={{ flex: 1, padding: "13px", background: "#F5F0EA", border: "none", borderRadius: "16px", fontFamily: F_UI, fontSize: "14px", fontWeight: 600, color: "#4A4A4A", cursor: "pointer" }}>Limpiar</button>
                <button onClick={() => { setPriceMin(sheetPriceMin); setPriceMax(sheetPriceMax); setShowPriceSheet(false); }} style={{ flex: 1, padding: "13px", background: CORAL, border: "none", borderRadius: "16px", fontFamily: F_UI, fontSize: "14px", fontWeight: 700, color: "#fff", cursor: "pointer" }}>Aplicar</button>
              </div>
            </div>
          </>
        )}

        {/* Barra de acción masiva (multi-select admin) */}
        {multiSelectMode && isAdmin && selectedIds.length > 0 && (
          <div style={{ position: "fixed", bottom: "80px", left: "50%", transform: "translateX(-50%)", zIndex: 1200, background: "#1A1A1A", borderRadius: "20px", padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px", boxShadow: "0 8px 32px rgba(0,0,0,0.3)", animation: "toastIn 0.25s ease", whiteSpace: "nowrap" }}>
            <span style={{ fontFamily: F_UI, fontSize: "13px", fontWeight: 700, color: "#fff" }}>{selectedIds.length} seleccionados</span>
            <span style={{ color: "#4A4A4A" }}>·</span>
            <button onClick={() => handleBulkAction("activate")}   style={{ fontFamily: F_UI, fontSize: "12px", fontWeight: 700, color: "#4ADE80", background: "none", border: "none", cursor: "pointer", padding: "4px 8px" }}>▶ Activar</button>
            <button onClick={() => handleBulkAction("deactivate")} style={{ fontFamily: F_UI, fontSize: "12px", fontWeight: 700, color: "#FB923C", background: "none", border: "none", cursor: "pointer", padding: "4px 8px" }}>⏸ Desactivar</button>
            <button onClick={() => handleBulkAction("delete")}     style={{ fontFamily: F_UI, fontSize: "12px", fontWeight: 700, color: "#F87171", background: "none", border: "none", cursor: "pointer", padding: "4px 8px" }}>🗑 Eliminar</button>
          </div>
        )}

        {/* Modal de atajos de teclado */}
        {showShortcuts && (
          <>
            <div onClick={() => setShowShortcuts(false)} style={{ position: "fixed", inset: 0, zIndex: 1300, background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }} />
            <div style={{
              position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)",
              zIndex: 1301, background: "#fff", borderRadius: "20px",
              padding: "28px 32px", width: "min(480px, 92vw)",
              boxShadow: "0 24px 64px rgba(0,0,0,0.22)",
              animation: "shortcutsIn 0.2s ease",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                <h3 style={{ fontFamily: F_UI, fontSize: "17px", fontWeight: 800, color: "#1A1A1A", margin: 0 }}>Atajos de teclado</h3>
                <button onClick={() => setShowShortcuts(false)} style={{ background: "none", border: "none", cursor: "pointer", padding: "4px" }}><X size={18} color="#9B948E" /></button>
              </div>
              {[
                { group: "Navegación" },
                { key: "/",         desc: "Enfocar la búsqueda" },
                { key: "Esc",       desc: "Cerrar modal / limpiar búsqueda" },
                { key: "?",         desc: "Mostrar / ocultar esta pantalla" },
                { group: "Grid de productos" },
                { key: "← → ↑ ↓",  desc: "Navegar entre tarjetas" },
                { key: "Enter",     desc: "Abrir producto seleccionado" },
                { key: "A",         desc: "Añadir al carrito" },
                { key: "F",         desc: "Agregar / quitar de favoritos" },
              ].map((item, i) => item.group ? (
                <p key={i} style={{ fontFamily: F_UI, fontSize: "10px", fontWeight: 800, color: "#9B948E", textTransform: "uppercase", letterSpacing: "1px", margin: i === 0 ? "0 0 8px" : "16px 0 8px" }}>{item.group}</p>
              ) : (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderTop: "1px solid #F5F0EA" }}>
                  <span style={{ fontFamily: F_UI, fontSize: "13px", color: "#4A4A4A" }}>{item.desc}</span>
                  <kbd style={{ fontFamily: "monospace", fontSize: "12px", fontWeight: 700, background: "#F5F0EA", border: "1px solid #EDE8E2", borderRadius: "6px", padding: "3px 8px", color: "#1A1A1A", boxShadow: "0 1px 0 #D0C8BF", whiteSpace: "nowrap" }}>{item.key}</kbd>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Menú contextual admin (clic derecho) */}
        {contextMenu && isAdmin && (
          <>
            <div onClick={() => setContextMenu(null)} style={{ position: "fixed", inset: 0, zIndex: 990 }} />
            <div style={{
              position: "fixed", top: contextMenu.y, left: contextMenu.x, zIndex: 991,
              background: "#fff", borderRadius: "14px",
              boxShadow: "0 8px 32px rgba(0,0,0,0.18)", border: "1px solid #EDE8E2",
              overflow: "hidden", minWidth: "168px",
              animation: "scaleIn 0.12s ease",
            }}>
              {[
                { label: "Editar", icon: "✏️", action: () => { setEditingProduct(contextMenu.product); setContextMenu(null); } },
                { label: contextMenu.product.is_active ? "Desactivar" : "Activar", icon: contextMenu.product.is_active ? "⏸" : "▶", action: () => { handleToggleActive(contextMenu.product.id, contextMenu.product.is_active); setContextMenu(null); } },
                { label: "Duplicar", icon: "📋", action: () => { handleDuplicate(contextMenu.product); setContextMenu(null); } },
                { label: "Eliminar", icon: "🗑", action: () => { if (window.confirm(`¿Eliminar "${contextMenu.product.name}"?`)) { handleDeleteProduct(contextMenu.product.id); } setContextMenu(null); }, danger: true },
              ].map(item => (
                <button
                  key={item.label}
                  onClick={item.action}
                  style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", padding: "11px 16px", background: "none", border: "none", cursor: "pointer", fontFamily: F_UI, fontSize: "13px", fontWeight: 500, color: item.danger ? "#EF4444" : "#1A1A1A", textAlign: "left", transition: "background 0.1s" }}
                  onMouseEnter={e => e.currentTarget.style.background = item.danger ? "#FFF1F0" : "#F8F5F1"}
                  onMouseLeave={e => e.currentTarget.style.background = "none"}
                >
                  <span>{item.icon}</span>
                  {item.label}
                </button>
              ))}
            </div>
          </>
        )}

        {/* Animación fly-to-cart */}
        {flyCart && (
          <div
            key={flyCart.key}
            style={{
              position: "fixed", top: flyCart.fromY, left: flyCart.fromX,
              width: "52px", height: "52px", borderRadius: "14px",
              overflow: "hidden", background: "#F5F0EA",
              zIndex: 2000, pointerEvents: "none",
              "--fly-dx": `${flyCart.dx}px`,
              "--fly-dy": `${flyCart.dy}px`,
              animation: "flyToCart 0.65s cubic-bezier(0.22,1,0.36,1) forwards",
              boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            {flyCart.src
              ? <img {...foto(flyCart.src, 80)} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", padding: "6px", boxSizing: "border-box" }} />
              : <span style={{ fontSize: "28px" }}>{flyCart.emoji}</span>
            }
          </div>
        )}

        {/* Banner instalación PWA */}
        {showInstallBanner && (
          <div style={{
            position: "fixed", bottom: "80px", left: "12px", right: "12px", zIndex: 1200,
            background: "#fff", borderRadius: "18px", padding: "14px 16px",
            boxShadow: "0 8px 32px rgba(0,0,0,0.18)", display: "flex", alignItems: "center", gap: "12px",
            border: "1px solid #EDE8E2", animation: "slideUp 0.35s cubic-bezier(0.16,1,0.3,1)",
          }}>
            <div style={{ width: "46px", height: "46px", borderRadius: "12px", overflow: "hidden", flexShrink: 0, background: "#F0F4FF" }}>
              <img src="/header-logo@2x.png" alt="S&K" style={{ width: "100%", height: "100%", objectFit: "contain", padding: "4px" }} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontFamily: F_UI, fontSize: "13px", fontWeight: 700, color: "#1A1A1A", margin: "0 0 2px" }}>Instalar Tienda S&K</p>
              <p style={{ fontFamily: F_UI, fontSize: "11px", color: "#6B6560", margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Acceso rápido desde tu pantalla de inicio</p>
            </div>
            <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
              <button
                onClick={() => { try { localStorage.setItem("sk_install_dismissed", "1"); } catch {} setShowInstallBanner(false); }}
                style={{ background: "none", border: "1px solid #EDE8E2", borderRadius: "10px", padding: "7px 10px", cursor: "pointer", fontFamily: F_UI, fontSize: "12px", color: "#6B6560", fontWeight: 500 }}
              >
                No
              </button>
              <button
                onClick={async () => {
                  if (!deferredPrompt.current) return;
                  deferredPrompt.current.prompt();
                  await deferredPrompt.current.userChoice.catch(() => {});
                  deferredPrompt.current = null;
                  setShowInstallBanner(false);
                }}
                style={{ background: CORAL, border: "none", borderRadius: "10px", padding: "7px 14px", cursor: "pointer", fontFamily: F_UI, fontSize: "12px", fontWeight: 700, color: "#fff" }}
              >
                Instalar
              </button>
            </div>
          </div>
        )}

        {/* Bottom nav — solo móvil */}
        {!showCart && (
          <nav className="bottom-nav">
            <button
              onClick={() => { setActiveCategory("all"); window.scrollTo({ top: 0, behavior: "smooth" }); setMenuOpen(false); }}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", background: "none", border: "none", cursor: "pointer", padding: "6px 16px", color: activeCategory === "all" ? CORAL : "#6B6560", flex: 1 }}
            >
              <Home size={22} strokeWidth={activeCategory === "all" ? 2.5 : 1.8} />
              <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "10px", fontWeight: activeCategory === "all" ? 700 : 500 }}>Inicio</span>
            </button>
            <button
              onClick={() => setShowMobileSearch(true)}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", background: "none", border: "none", cursor: "pointer", padding: "6px 16px", color: "#6B6560", flex: 1 }}
            >
              <Search size={22} strokeWidth={1.8} />
              <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "10px", fontWeight: 500 }}>Buscar</span>
            </button>
            <button
              onClick={() => setShowCart(true)}
              onTouchStart={(e) => { cartBtnTouchY.current = e.touches[0].clientY; }}
              onTouchEnd={(e) => { if (cartBtnTouchY.current !== null && e.changedTouches[0].clientY - cartBtnTouchY.current < -40) setShowCart(true); cartBtnTouchY.current = null; }}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", background: "none", border: "none", cursor: "pointer", padding: "6px 16px", position: "relative", flex: 1, color: "#6B6560" }}
            >
              <ShoppingBag size={22} strokeWidth={1.8} />
              {cartCount > 0 && (
                <span style={{ position: "absolute", top: "2px", right: "calc(50% - 18px)", background: CORAL, color: "#fff", borderRadius: "10px", fontSize: "9px", fontWeight: 800, padding: "1px 5px", minWidth: "16px", textAlign: "center", fontFamily: "var(--font-roboto), sans-serif" }}>
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
              <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "10px", fontWeight: 500 }}>Carrito</span>
            </button>
            <a
              href="https://wa.me/573225306651"
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", textDecoration: "none", padding: "6px 16px", color: "#6B6560", flex: 1 }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="#25D366">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
              </svg>
              <span style={{ fontFamily: "var(--font-roboto), sans-serif", fontSize: "10px", fontWeight: 500 }}>WhatsApp</span>
            </a>
          </nav>
        )}

        {/* Botones flotantes: columna derecha en desktop / barra inferior en móvil */}
        {/* Botón volver arriba — desktop dentro de floating-btns, móvil independiente */}
        {!showCart && showScrollTop && (
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="scroll-top-btn"
            title="Volver arriba"
            style={{
              position: "fixed", zIndex: 800,
              width: "44px", height: "44px", borderRadius: "50%",
              background: CORAL, border: "none", cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: "0 4px 16px rgba(37,99,235,0.4)",
              transition: "transform 0.2s ease, box-shadow 0.2s ease",
              animation: "fadeInUp 0.25s ease",
            }}
            onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.12)"; e.currentTarget.style.boxShadow = "0 6px 24px rgba(37,99,235,0.55)"; }}
            onMouseLeave={e => { e.currentTarget.style.transform = "scale(1)"; e.currentTarget.style.boxShadow = "0 4px 16px rgba(37,99,235,0.4)"; }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="18 15 12 9 6 15"/>
            </svg>
          </button>
        )}

        {!showCart && (
          <div className="floating-btns">
            {/* espacio reservado — scroll-top ahora es independiente */}
            <a
              href="https://wa.me/573225306651"
              target="_blank"
              rel="noopener noreferrer"
              title="Escríbenos por WhatsApp"
              style={{
                position: "fixed", bottom: "88px", right: "24px", zIndex: 800,
                width: "52px", height: "52px", borderRadius: "50%",
                background: "#25D366",
                display: "flex", alignItems: "center", justifyContent: "center",
                boxShadow: "0 4px 20px rgba(37,211,102,0.5)",
                transition: "transform 0.2s ease, box-shadow 0.2s ease",
                textDecoration: "none",
              }}
              onMouseEnter={e => {
                e.currentTarget.style.transform = "scale(1.12)";
                e.currentTarget.style.boxShadow = "0 6px 28px rgba(37,211,102,0.7)";
              }}
              onMouseLeave={e => {
                e.currentTarget.style.transform = "scale(1)";
                e.currentTarget.style.boxShadow = "0 4px 20px rgba(37,211,102,0.5)";
              }}
            >
              <svg width="28" height="28" viewBox="0 0 32 32" fill="#fff" xmlns="http://www.w3.org/2000/svg">
                <path d="M16 3C9.373 3 4 8.373 4 15c0 2.385.668 4.61 1.832 6.51L4 29l7.695-1.81A12.94 12.94 0 0016 28c6.627 0 12-5.373 12-12S22.627 3 16 3zm0 2c5.523 0 10 4.477 10 10s-4.477 10-10 10a10.94 10.94 0 01-5.29-1.358l-.37-.215-4.57 1.075 1.1-4.46-.23-.385A9.953 9.953 0 016 15C6 9.477 10.477 5 16 5zm-3.17 5.5c-.22 0-.576.082-.878.41-.303.327-1.155 1.13-1.155 2.755s1.182 3.196 1.347 3.417c.165.22 2.32 3.726 5.724 5.075 2.843 1.12 3.405.9 4.02.845.613-.056 1.98-.81 2.26-1.593.28-.782.28-1.453.196-1.593-.083-.14-.303-.22-.634-.385-.33-.165-1.98-.978-2.286-1.09-.303-.11-.524-.165-.744.165-.22.33-.854 1.09-1.046 1.31-.193.22-.385.248-.716.083-.33-.165-1.394-.514-2.654-1.638-.98-.875-1.64-1.956-1.833-2.286-.192-.33-.02-.508.145-.672.148-.148.33-.385.495-.578.165-.193.22-.33.33-.55.11-.22.055-.413-.028-.578-.082-.165-.738-1.797-1.018-2.458-.27-.644-.544-.556-.744-.556z"/>
              </svg>
            </a>
            <a
              href="https://www.facebook.com/profile.php?id=61567143641146"
              target="_blank"
              rel="noopener noreferrer"
              title="Síguenos en Facebook"
              style={{
                position: "fixed", bottom: "24px", right: "24px", zIndex: 800,
                width: "52px", height: "52px", borderRadius: "50%",
                background: "#1877F2",
                display: "flex", alignItems: "center", justifyContent: "center",
                boxShadow: "0 4px 20px rgba(24,119,242,0.45)",
                transition: "transform 0.2s ease, box-shadow 0.2s ease",
                textDecoration: "none",
              }}
              onMouseEnter={e => {
                e.currentTarget.style.transform = "scale(1.12)";
                e.currentTarget.style.boxShadow = "0 6px 28px rgba(24,119,242,0.6)";
              }}
              onMouseLeave={e => {
                e.currentTarget.style.transform = "scale(1)";
                e.currentTarget.style.boxShadow = "0 4px 20px rgba(24,119,242,0.45)";
              }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="#fff" xmlns="http://www.w3.org/2000/svg">
                <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.791-4.697 4.533-4.697 1.313 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.887v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/>
              </svg>
            </a>
          </div>
        )}
      </div>
    </>
  );
}
