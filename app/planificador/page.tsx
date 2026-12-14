import { redirect } from "next/navigation";

// El Planificador se unificó con Previsión (decisión de Pablo, 14-12-2026): su proyección
// de patrimonio es ahora la sección «Patrimonio a 30 años» de Previsión. La ruta se mantiene
// para que los enlaces y marcadores antiguos sigan funcionando.
export default function PlanificadorPage() {
  redirect("/prevision");
}
