"""Regenera docs/PROYECTO_COMPLETO_V2.html y docs/PROYECTO_COMPLETO_V2.pdf
desde docs/PROYECTO_COMPLETO.md usando Microsoft Edge / Chrome headless
(100% autocontenido, sin dependencias externas de pip).
"""

import html
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MD_PATH = ROOT / "docs" / "PROYECTO_COMPLETO.md"
HTML_PATH = ROOT / "docs" / "PROYECTO_COMPLETO_V2.html"
PDF_PATH = ROOT / "docs" / "PROYECTO_COMPLETO_V2.pdf"

EDGE_CANDIDATES = [
    Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
    Path(r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"),
    Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe"),
]

SVG_USE_CASES = """
<div class="diagram-box">
<div class="diagram-title">Diagrama de Casos de Uso — Sistema Multi-Tenant de Ventas y Stock (v2.0)</div>
<svg viewBox="0 0 920 620" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;font-family:Segoe UI,Arial,sans-serif;">
  <rect x="170" y="10" width="735" height="600" rx="10" fill="#f8fafc" stroke="#334155" stroke-width="2" stroke-dasharray="6,4"/>
  <text x="537" y="34" text-anchor="middle" font-size="14" font-weight="700" fill="#1e3a8a">Sistema de Gestión de Ventas y Stock (Multi-Tenant · Expo + Kafka)</text>
  <g transform="translate(30,65)">
    <rect x="0" y="0" width="110" height="44" rx="6" fill="#fef3c7" stroke="#b45309" stroke-width="1.5"/>
    <text x="55" y="19" text-anchor="middle" font-size="11" font-weight="700" fill="#92400e">Equipo</text>
    <text x="55" y="34" text-anchor="middle" font-size="11" font-weight="700" fill="#92400e">Proveedor</text>
  </g>
  <g transform="translate(30,205)">
    <rect x="0" y="0" width="110" height="44" rx="6" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.5"/>
    <text x="55" y="26" text-anchor="middle" font-size="12" font-weight="700" fill="#1e3a8a">Administrador</text>
  </g>
  <g transform="translate(30,425)">
    <rect x="0" y="0" width="110" height="44" rx="6" fill="#dcfce7" stroke="#15803d" stroke-width="1.5"/>
    <text x="55" y="26" text-anchor="middle" font-size="12" font-weight="700" fill="#14532d">Encargado</text>
  </g>
  <rect x="190" y="48" width="700" height="62" rx="6" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="202" y="64" font-size="10" font-weight="700" fill="#475569">AUTENTICACIÓN Y PROVISIONAMIENTO</text>
  <ellipse cx="330" cy="86" rx="115" ry="17" fill="#fef3c7" stroke="#b45309"/>
  <text x="330" y="90" text-anchor="middle" font-size="10.5" fill="#1e293b">Provisionar Administrador</text>
  <ellipse cx="640" cy="86" rx="115" ry="17" fill="#f1f5f9" stroke="#475569"/>
  <text x="640" y="90" text-anchor="middle" font-size="10.5" fill="#1e293b">CU-02 Iniciar sesión</text>
  <rect x="190" y="120" width="700" height="96" rx="6" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="202" y="136" font-size="10" font-weight="700" fill="#475569">ADMINISTRACIÓN (SOLO ADMINISTRADOR · POR ORGANIZACIÓN)</text>
  <ellipse cx="305" cy="158" rx="95" ry="15" fill="#eff6ff" stroke="#1d4ed8"/>
  <text x="305" y="162" text-anchor="middle" font-size="10" fill="#1e293b">CU-12 Registrar sucursal</text>
  <ellipse cx="535" cy="158" rx="95" ry="15" fill="#eff6ff" stroke="#1d4ed8"/>
  <text x="535" y="162" text-anchor="middle" font-size="10" fill="#1e293b">CU-16 Modificar sucursal</text>
  <ellipse cx="765" cy="158" rx="95" ry="15" fill="#eff6ff" stroke="#1d4ed8"/>
  <text x="765" y="162" text-anchor="middle" font-size="10" fill="#1e293b">CU-17 Dar de baja sucursal</text>
  <ellipse cx="305" cy="195" rx="95" ry="15" fill="#eff6ff" stroke="#1d4ed8"/>
  <text x="305" y="199" text-anchor="middle" font-size="10" fill="#1e293b">CU-13 Registrar encargado</text>
  <ellipse cx="535" cy="195" rx="95" ry="15" fill="#eff6ff" stroke="#1d4ed8"/>
  <text x="535" y="199" text-anchor="middle" font-size="10" fill="#1e293b">CU-18 Modificar encargado</text>
  <ellipse cx="765" cy="195" rx="95" ry="15" fill="#eff6ff" stroke="#1d4ed8"/>
  <text x="765" y="199" text-anchor="middle" font-size="10" fill="#1e293b">CU-19 Dar de baja encargado</text>
  <rect x="190" y="226" width="700" height="58" rx="6" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="202" y="242" font-size="10" font-weight="700" fill="#475569">VENTAS (ENCARGADO)</text>
  <ellipse cx="370" cy="260" rx="140" ry="16" fill="#f0fdf4" stroke="#15803d"/>
  <text x="370" y="264" text-anchor="middle" font-size="10.5" fill="#1e293b">CU-03 Registrar venta (Bolsa / Kg)</text>
  <ellipse cx="710" cy="260" rx="130" ry="16" fill="#fef2f2" stroke="#b91c1c"/>
  <text x="710" y="264" text-anchor="middle" font-size="10.5" fill="#1e293b">CU-24 Terminar bolsa (Merma)</text>
  <line x1="510" y1="260" x2="580" y2="260" stroke="#64748b" stroke-dasharray="4,3"/>
  <text x="545" y="255" text-anchor="middle" font-size="9" fill="#64748b">«extend»</text>
  <rect x="190" y="294" width="700" height="104" rx="6" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="202" y="310" font-size="10" font-weight="700" fill="#475569">STOCK Y PRECIOS POR SUCURSAL EN KG (ENCARGADO Y ADMINISTRADOR)</text>
  <ellipse cx="305" cy="336" rx="95" ry="15" fill="#f0fdfa" stroke="#0f766e"/>
  <text x="305" y="340" text-anchor="middle" font-size="10" fill="#1e293b">CU-05 Consultar stock</text>
  <ellipse cx="535" cy="336" rx="95" ry="15" fill="#f0fdfa" stroke="#0f766e"/>
  <text x="535" y="340" text-anchor="middle" font-size="10" fill="#1e293b">CU-23 Consultar producto</text>
  <ellipse cx="765" cy="336" rx="105" ry="15" fill="#f0fdfa" stroke="#0f766e"/>
  <text x="765" y="340" text-anchor="middle" font-size="10" fill="#1e293b">CU-04 Ingreso mercadería / Inicial</text>
  <ellipse cx="305" cy="374" rx="95" ry="15" fill="#f0fdfa" stroke="#0f766e"/>
  <text x="305" y="378" text-anchor="middle" font-size="10" fill="#1e293b">CU-06 Actualizar precios</text>
  <ellipse cx="535" cy="374" rx="95" ry="15" fill="#f0fdfa" stroke="#0f766e"/>
  <text x="535" y="378" text-anchor="middle" font-size="10" fill="#1e293b">CU-08 Valorización FIFO</text>
  <ellipse cx="765" cy="374" rx="105" ry="15" fill="#f0fdfa" stroke="#0f766e"/>
  <text x="765" y="378" text-anchor="middle" font-size="10" fill="#1e293b">CU-09 Baja producto en sucursal</text>
  <rect x="190" y="408" width="700" height="100" rx="6" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="202" y="424" font-size="10" font-weight="700" fill="#475569">REPORTES (SUCURSAL Y CONSOLIDADOS DE ORGANIZACIÓN)</text>
  <ellipse cx="315" cy="448" rx="105" ry="15" fill="#fff7ed" stroke="#c2410c"/>
  <text x="315" y="452" text-anchor="middle" font-size="10" fill="#1e293b">CU-07 Reporte mensual sucursal</text>
  <ellipse cx="560" cy="448" rx="105" ry="15" fill="#fefce8" stroke="#a16207"/>
  <text x="560" y="452" text-anchor="middle" font-size="10" fill="#1e293b">CU-14 Ventas consolidado</text>
  <ellipse cx="780" cy="448" rx="98" ry="15" fill="#fefce8" stroke="#a16207"/>
  <text x="780" y="452" text-anchor="middle" font-size="10" fill="#1e293b">CU-20 Top productos</text>
  <ellipse cx="420" cy="486" rx="115" ry="15" fill="#fefce8" stroke="#a16207"/>
  <text x="420" y="490" text-anchor="middle" font-size="10" fill="#1e293b">CU-21 Gastos fijos consolidado</text>
  <ellipse cx="700" cy="486" rx="130" ry="15" fill="#fefce8" stroke="#a16207"/>
  <text x="700" y="490" text-anchor="middle" font-size="10" fill="#1e293b">CU-22 Rentabilidad neta consolidada</text>
  <rect x="190" y="518" width="700" height="78" rx="6" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="202" y="534" font-size="10" font-weight="700" fill="#475569">GASTOS FIJOS Y ANOTACIONES POR SUCURSAL (ENCARGADO Y ADMINISTRADOR)</text>
  <ellipse cx="305" cy="566" rx="95" ry="15" fill="#f5f3ff" stroke="#6d28d9"/>
  <text x="305" y="570" text-anchor="middle" font-size="10" fill="#1e293b">CU-11 Registrar gasto fijo</text>
  <ellipse cx="535" cy="566" rx="95" ry="15" fill="#f5f3ff" stroke="#6d28d9"/>
  <text x="535" y="570" text-anchor="middle" font-size="10" fill="#1e293b">CU-10 Gestionar anotaciones</text>
  <ellipse cx="765" cy="566" rx="95" ry="15" fill="#f5f3ff" stroke="#6d28d9"/>
  <text x="765" y="570" text-anchor="middle" font-size="10" fill="#1e293b">CU-15 Ver anotaciones</text>
  <line x1="140" y1="87" x2="215" y2="87" stroke="#b45309" stroke-width="1.5"/>
  <line x1="140" y1="215" x2="190" y2="165" stroke="#1d4ed8" stroke-width="1.4"/>
  <line x1="140" y1="225" x2="190" y2="345" stroke="#1d4ed8" stroke-width="1.4"/>
  <line x1="140" y1="235" x2="190" y2="460" stroke="#1d4ed8" stroke-width="1.4"/>
  <line x1="140" y1="242" x2="190" y2="555" stroke="#1d4ed8" stroke-width="1.4"/>
  <line x1="140" y1="435" x2="190" y2="260" stroke="#15803d" stroke-width="1.4"/>
  <line x1="140" y1="442" x2="190" y2="345" stroke="#15803d" stroke-width="1.4"/>
  <line x1="140" y1="450" x2="190" y2="450" stroke="#15803d" stroke-width="1.4"/>
  <line x1="140" y1="460" x2="190" y2="560" stroke="#15803d" stroke-width="1.4"/>
</svg>
</div>
"""

SVG_DER = """
<div class="diagram-box">
<div class="diagram-title">Diagrama Entidad-Relación (DER) — Modelo Normalizado en Kg y Multi-Tenant</div>
<svg viewBox="0 0 920 650" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;font-family:Segoe UI,Arial,sans-serif;">
  <defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3 z" fill="#475569"/></marker></defs>
  <rect x="0" y="0" width="920" height="650" rx="8" fill="#f8fafc" stroke="#cbd5e1"/>
  <g transform="translate(335,18)">
    <rect width="250" height="92" rx="6" fill="#fff" stroke="#1e3a8a" stroke-width="1.8"/>
    <rect width="250" height="24" rx="6" fill="#1e3a8a"/>
    <text x="125" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">ORGANIZACION</text>
    <text x="10" y="42" font-size="10" fill="#0f172a">PK id_organizacion (INT)</text>
    <text x="10" y="58" font-size="10" fill="#334155">nombre (VARCHAR 100)</text>
    <text x="10" y="74" font-size="10" fill="#334155">activa (BOOLEAN) · fecha_creacion</text>
  </g>
  <g transform="translate(20,145)">
    <rect width="235" height="122" rx="6" fill="#fff" stroke="#15803d" stroke-width="1.8"/>
    <rect width="235" height="24" rx="6" fill="#15803d"/>
    <text x="117" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">PRODUCTO</text>
    <text x="10" y="42" font-size="10" fill="#0f172a">PK id_producto (INT)</text>
    <text x="10" y="58" font-size="10" fill="#334155">FK id_organizacion (INT)</text>
    <text x="10" y="74" font-size="10" fill="#334155">nombre · marca · categoria</text>
    <text x="10" y="90" font-size="10" font-weight="700" fill="#15803d">peso_bolsa_kg (DECIMAL 10,3)</text>
  </g>
  <g transform="translate(342,145)">
    <rect width="236" height="110" rx="6" fill="#fff" stroke="#1d4ed8" stroke-width="1.8"/>
    <rect width="236" height="24" rx="6" fill="#1d4ed8"/>
    <text x="118" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">SUCURSAL</text>
    <text x="10" y="42" font-size="10" fill="#0f172a">PK id_sucursal (INT)</text>
    <text x="10" y="58" font-size="10" fill="#334155">FK id_organizacion (INT)</text>
    <text x="10" y="74" font-size="10" fill="#334155">nombre (UK por org) · direccion</text>
    <text x="10" y="90" font-size="10" fill="#334155">activa (BOOLEAN)</text>
  </g>
  <g transform="translate(665,145)">
    <rect width="235" height="122" rx="6" fill="#fff" stroke="#1d4ed8" stroke-width="1.8"/>
    <rect width="235" height="24" rx="6" fill="#1d4ed8"/>
    <text x="117" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">USUARIO</text>
    <text x="10" y="42" font-size="10" fill="#0f172a">PK id_usuario (INT)</text>
    <text x="10" y="58" font-size="10" fill="#334155">FK id_organizacion · id_sucursal (NULL Admin)</text>
    <text x="10" y="74" font-size="10" fill="#334155">nombre · email (UK) · password_hash</text>
    <text x="10" y="90" font-size="10" fill="#334155">rol (ENCARGADO | ADMINISTRADOR)</text>
    <text x="10" y="106" font-size="10" fill="#334155">activo (BOOLEAN)</text>
  </g>
  <g transform="translate(20,305)">
    <rect width="250" height="132" rx="6" fill="#fff" stroke="#b45309" stroke-width="1.8"/>
    <rect width="250" height="24" rx="6" fill="#b45309"/>
    <text x="125" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">STOCK_SUCURSAL</text>
    <text x="10" y="42" font-size="10" fill="#0f172a">PK,FK id_sucursal · id_producto</text>
    <text x="10" y="58" font-size="10" font-weight="700" fill="#b45309">cantidad_disponible_kg (DEC 10,3)</text>
    <text x="10" y="74" font-size="10" fill="#334155">precio_venta_bolsa (DEC 10,2)</text>
    <text x="10" y="90" font-size="10" fill="#334155">precio_venta_kg (DEC 10,2)</text>
    <text x="10" y="106" font-size="10" fill="#334155">stock_minimo_kg · activo (BOOL)</text>
  </g>
  <g transform="translate(20,475)">
    <rect width="250" height="148" rx="6" fill="#fff" stroke="#15803d" stroke-width="1.8"/>
    <rect width="250" height="24" rx="6" fill="#15803d"/>
    <text x="125" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">LOTE (FIFO)</text>
    <text x="10" y="42" font-size="10" fill="#0f172a">PK id_lote (INT)</text>
    <text x="10" y="58" font-size="10" fill="#334155">FK id_producto · id_sucursal · id_usuario</text>
    <text x="10" y="74" font-size="10" fill="#334155">cantidad_ingresada_kg (DEC 10,3)</text>
    <text x="10" y="90" font-size="10" fill="#334155">cantidad_restante_kg (DEC 10,3)</text>
    <text x="10" y="106" font-size="10" fill="#334155">precio_compra_kg (DEC 10,2)</text>
    <text x="10" y="122" font-size="10" fill="#334155">es_stock_inicial (BOOL) · fecha_ingreso</text>
  </g>
  <g transform="translate(342,295)">
    <rect width="236" height="95" rx="6" fill="#fff" stroke="#6d28d9" stroke-width="1.8"/>
    <rect width="236" height="24" rx="6" fill="#6d28d9"/>
    <text x="118" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">VENTA</text>
    <text x="10" y="42" font-size="10" fill="#0f172a">PK id_venta (INT)</text>
    <text x="10" y="58" font-size="10" fill="#334155">FK id_sucursal · id_usuario</text>
    <text x="10" y="74" font-size="10" fill="#334155">fecha_hora (DATETIME) · total</text>
  </g>
  <g transform="translate(342,415)">
    <rect width="236" height="115" rx="6" fill="#fff" stroke="#6d28d9" stroke-width="1.8"/>
    <rect width="236" height="24" rx="6" fill="#6d28d9"/>
    <text x="118" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">DETALLE_VENTA</text>
    <text x="10" y="42" font-size="10" fill="#0f172a">PK id_detalle (INT)</text>
    <text x="10" y="58" font-size="10" fill="#334155">FK id_venta · id_producto</text>
    <text x="10" y="74" font-size="10" fill="#334155">formato (BOLSA | KG) · cantidad</text>
    <text x="10" y="90" font-size="10" fill="#334155">kg_descontados · precio_aplicado · subtotal</text>
  </g>
  <g transform="translate(342,545)">
    <rect width="236" height="88" rx="6" fill="#fff" stroke="#b45309" stroke-width="1.8"/>
    <rect width="236" height="24" rx="6" fill="#b45309"/>
    <text x="118" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">CONSUMO_LOTE</text>
    <text x="10" y="42" font-size="10" fill="#0f172a">PK,FK id_detalle · id_lote</text>
    <text x="10" y="58" font-size="10" fill="#334155">cantidad_consumida_kg (DEC 10,3)</text>
    <text x="10" y="74" font-size="10" fill="#334155">costo_unitario_kg (DEC 10,2)</text>
  </g>
  <g transform="translate(650,305)">
    <rect width="250" height="122" rx="6" fill="#fff" stroke="#b91c1c" stroke-width="1.8"/>
    <rect width="250" height="24" rx="6" fill="#b91c1c"/>
    <text x="125" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">AJUSTE_STOCK (Terminar Bolsa)</text>
    <text x="10" y="42" font-size="10" fill="#0f172a">PK id_ajuste (INT)</text>
    <text x="10" y="58" font-size="10" fill="#334155">FK id_sucursal · id_producto · id_lote · id_usuario</text>
    <text x="10" y="74" font-size="10" fill="#334155">tipo (MERMA_CIERRE_BOLSA | AJUSTE)</text>
    <text x="10" y="90" font-size="10" fill="#334155">cantidad_kg · motivo · fecha_hora</text>
  </g>
  <g transform="translate(650,448)">
    <rect width="250" height="86" rx="6" fill="#fff" stroke="#be123c" stroke-width="1.6"/>
    <rect width="250" height="24" rx="6" fill="#be123c"/>
    <text x="125" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">GASTO_FIJO</text>
    <text x="10" y="42" font-size="10" fill="#0f172a">PK id_gasto (INT) · FK id_sucursal</text>
    <text x="10" y="58" font-size="10" fill="#334155">descripcion · monto · periodo (AAAA-MM)</text>
  </g>
  <g transform="translate(650,550)">
    <rect width="250" height="84" rx="6" fill="#fff" stroke="#be123c" stroke-width="1.6"/>
    <rect width="250" height="24" rx="6" fill="#be123c"/>
    <text x="125" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">ANOTACION</text>
    <text x="10" y="42" font-size="10" fill="#0f172a">PK id_anotacion (INT)</text>
    <text x="10" y="58" font-size="10" fill="#334155">FK id_sucursal · id_usuario · contenido · fecha</text>
  </g>
  <line x1="335" y1="75" x2="140" y2="145" stroke="#475569" stroke-width="1.3" marker-end="url(#arrow)"/>
  <line x1="460" y1="110" x2="460" y2="145" stroke="#475569" stroke-width="1.3" marker-end="url(#arrow)"/>
  <line x1="585" y1="75" x2="770" y2="145" stroke="#475569" stroke-width="1.3" marker-end="url(#arrow)"/>
  <line x1="578" y1="195" x2="665" y2="195" stroke="#475569" stroke-width="1.3" marker-end="url(#arrow)"/>
  <line x1="135" y1="267" x2="135" y2="305" stroke="#475569" stroke-width="1.3" marker-end="url(#arrow)"/>
  <line x1="342" y1="220" x2="270" y2="340" stroke="#475569" stroke-width="1.3" marker-end="url(#arrow)"/>
  <line x1="460" y1="255" x2="460" y2="295" stroke="#475569" stroke-width="1.3" marker-end="url(#arrow)"/>
  <line x1="460" y1="390" x2="460" y2="415" stroke="#475569" stroke-width="1.3" marker-end="url(#arrow)"/>
  <line x1="460" y1="530" x2="460" y2="545" stroke="#475569" stroke-width="1.3" marker-end="url(#arrow)"/>
  <line x1="270" y1="588" x2="342" y2="588" stroke="#475569" stroke-width="1.3" marker-end="url(#arrow)"/>
  <line x1="270" y1="540" x2="650" y2="375" stroke="#b91c1c" stroke-width="1.1" stroke-dasharray="4,3"/>
</svg>
</div>
"""

SVG_ARCH = """
<div class="diagram-box">
<div class="diagram-title">Arquitectura de Capas y Bus de Eventos Apache Kafka</div>
<svg viewBox="0 0 900 390" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;font-family:Segoe UI,Arial,sans-serif;">
  <defs><marker id="arr2" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3 z" fill="#334155"/></marker></defs>
  <rect x="20" y="15" width="860" height="82" rx="10" fill="#312e81"/>
  <text x="40" y="38" font-size="12" font-weight="700" fill="#e0e7ff">CAPA DE PRESENTACIÓN (React Native + Expo)</text>
  <rect x="40" y="48" width="380" height="36" rx="6" fill="#4338ca" stroke="#818cf8"/>
  <text x="230" y="71" text-anchor="middle" font-size="11.5" fill="#fff">App Nativa Android / iOS (Encargado y Admin)</text>
  <rect x="480" y="48" width="380" height="36" rx="6" fill="#4338ca" stroke="#818cf8"/>
  <text x="670" y="71" text-anchor="middle" font-size="11.5" fill="#fff">Expo Web (Panel Admin Multi-Sucursal y POS Web)</text>
  <line x1="450" y1="97" x2="450" y2="128" stroke="#334155" stroke-width="2" marker-end="url(#arr2)"/>
  <text x="462" y="117" font-size="10.5" font-weight="600" fill="#334155">HTTPS / API REST (JWT + Multi-Tenant Guard)</text>
  <rect x="20" y="132" width="860" height="125" rx="10" fill="#1e293b"/>
  <text x="40" y="154" font-size="12" font-weight="700" fill="#94a3b8">CAPA DE LÓGICA DE NEGOCIO (Node.js + Express)</text>
  <rect x="40" y="168" width="250" height="72" rx="6" fill="#0f172a" stroke="#38bdf8"/>
  <text x="165" y="190" text-anchor="middle" font-size="11" font-weight="700" fill="#e0f2fe">Rutas y Controladores</text>
  <text x="165" y="210" text-anchor="middle" font-size="10" fill="#bae6fd">Validación Zod · Roles · Org</text>
  <rect x="325" y="168" width="250" height="72" rx="6" fill="#0f172a" stroke="#34d399"/>
  <text x="450" y="190" text-anchor="middle" font-size="11" font-weight="700" fill="#d1fae5">Servicios Transaccionales</text>
  <text x="450" y="210" text-anchor="middle" font-size="10" fill="#a7f3d0">FIFO en Kg · Terminar Bolsa · Precios</text>
  <rect x="610" y="168" width="250" height="72" rx="6" fill="#0f172a" stroke="#fbbf24"/>
  <text x="735" y="190" text-anchor="middle" font-size="11" font-weight="700" fill="#fef3c7">Kafka Producer &amp; Consumers</text>
  <text x="735" y="210" text-anchor="middle" font-size="10" fill="#fde68a">Alertas · Métricas · Auditoría</text>
  <line x1="290" y1="204" x2="323" y2="204" stroke="#94a3b8" stroke-width="1.6" marker-end="url(#arr2)"/>
  <line x1="575" y1="204" x2="608" y2="204" stroke="#94a3b8" stroke-width="1.6" marker-end="url(#arr2)"/>
  <line x1="250" y1="257" x2="250" y2="292" stroke="#334155" stroke-width="2" marker-end="url(#arr2)"/>
  <text x="262" y="279" font-size="10" font-weight="600" fill="#334155">Prisma ORM (ACID)</text>
  <line x1="690" y1="257" x2="690" y2="292" stroke="#334155" stroke-width="2" marker-end="url(#arr2)"/>
  <text x="702" y="279" font-size="10" font-weight="600" fill="#334155">Eventos (key: id_sucursal)</text>
  <rect x="20" y="295" width="420" height="78" rx="10" fill="#78350f"/>
  <text x="230" y="325" text-anchor="middle" font-size="13" font-weight="700" fill="#fef3c7">Base de Datos MySQL Community</text>
  <text x="230" y="348" text-anchor="middle" font-size="10.5" fill="#fde68a">Transacciones ACID · Lotes FIFO · Aislamiento Multi-Tenant</text>
  <rect x="460" y="295" width="420" height="78" rx="10" fill="#064e3b"/>
  <text x="670" y="325" text-anchor="middle" font-size="13" font-weight="700" fill="#d1fae5">Apache Kafka (Event Bus)</text>
  <text x="670" y="348" text-anchor="middle" font-size="10.5" fill="#a7f3d0">venta.registrada · stock.ingresado · stock.ajustado · stock.bajo</text>
</svg>
</div>
"""

SVG_SEQ = """
<div class="diagram-box">
<div class="diagram-title">Flujo Híbrido: Transacción Síncrona (ACID) + Evento Asíncrono (Kafka)</div>
<svg viewBox="0 0 900 265" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;font-family:Segoe UI,Arial,sans-serif;">
  <defs><marker id="arr3" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3 z" fill="#1e293b"/></marker></defs>
  <rect x="25" y="12" width="140" height="30" rx="5" fill="#dcfce7" stroke="#15803d"/>
  <text x="95" y="31" text-anchor="middle" font-size="11" font-weight="700">Encargado (Expo)</text>
  <rect x="245" y="12" width="140" height="30" rx="5" fill="#dbeafe" stroke="#1d4ed8"/>
  <text x="315" y="31" text-anchor="middle" font-size="11" font-weight="700">Backend Express</text>
  <rect x="475" y="12" width="140" height="30" rx="5" fill="#fef3c7" stroke="#b45309"/>
  <text x="545" y="31" text-anchor="middle" font-size="11" font-weight="700">MySQL (Prisma)</text>
  <rect x="705" y="12" width="160" height="30" rx="5" fill="#d1fae5" stroke="#065f46"/>
  <text x="785" y="31" text-anchor="middle" font-size="11" font-weight="700">Kafka + Consumers</text>
  <line x1="95" y1="42" x2="95" y2="250" stroke="#94a3b8" stroke-dasharray="4,3"/>
  <line x1="315" y1="42" x2="315" y2="250" stroke="#94a3b8" stroke-dasharray="4,3"/>
  <line x1="545" y1="42" x2="545" y2="250" stroke="#94a3b8" stroke-dasharray="4,3"/>
  <line x1="785" y1="42" x2="785" y2="250" stroke="#94a3b8" stroke-dasharray="4,3"/>
  <line x1="95" y1="70" x2="313" y2="70" stroke="#1e293b" stroke-width="1.5" marker-end="url(#arr3)"/>
  <text x="204" y="64" text-anchor="middle" font-size="10">1. POST /ventas (formato, cantidad)</text>
  <line x1="315" y1="102" x2="543" y2="102" stroke="#1e293b" stroke-width="1.5" marker-end="url(#arr3)"/>
  <text x="429" y="96" text-anchor="middle" font-size="10">2. ACID: validar stock kg + FIFO + VENTA</text>
  <line x1="545" y1="132" x2="317" y2="132" stroke="#15803d" stroke-width="1.5" stroke-dasharray="4,2" marker-end="url(#arr3)"/>
  <text x="429" y="126" text-anchor="middle" font-size="10" fill="#15803d">3. COMMIT OK</text>
  <line x1="315" y1="162" x2="97" y2="162" stroke="#15803d" stroke-width="1.5" stroke-dasharray="4,2" marker-end="url(#arr3)"/>
  <text x="204" y="156" text-anchor="middle" font-size="10" fill="#15803d">4. 201 Created (respuesta inmediata)</text>
  <line x1="315" y1="194" x2="783" y2="194" stroke="#065f46" stroke-width="1.5" marker-end="url(#arr3)"/>
  <text x="549" y="188" text-anchor="middle" font-size="10" fill="#065f46">5. Publicar "venta.registrada" (async, key: id_sucursal)</text>
  <line x1="785" y1="226" x2="547" y2="226" stroke="#b45309" stroke-width="1.5" stroke-dasharray="4,2" marker-end="url(#arr3)"/>
  <text x="666" y="220" text-anchor="middle" font-size="10" fill="#b45309">6. Si stock &lt;= mínimo: emitir "stock.bajo" y guardar alerta</text>
</svg>
</div>
"""


def inline_fmt(text: str) -> str:
    s = html.escape(text)
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    s = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"\*([^*]+)\*", r"<em>\1</em>", s)
    return s


def md_to_html(md: str) -> str:
    mermaid_blocks = [SVG_USE_CASES, SVG_DER, SVG_ARCH, SVG_SEQ]
    idx = 0

    def repl_mermaid(_match):
        nonlocal idx
        token = f"\n@@SVG_BLOCK_{min(idx, len(mermaid_blocks) - 1)}@@\n"
        idx += 1
        return token

    md = re.sub(r"```mermaid\n.*?```", repl_mermaid, md, flags=re.DOTALL)
    lines = md.splitlines()
    out, in_ul, in_ol, in_table = [], False, False, False

    def close_lists():
        nonlocal in_ul, in_ol
        if in_ul:
            out.append("</ul>")
            in_ul = False
        if in_ol:
            out.append("</ol>")
            in_ol = False

    def close_table():
        nonlocal in_table
        if in_table:
            out.append("</tbody></table>")
            in_table = False

    for line in lines:
        stripped = line.strip()
        if stripped.startswith("@@SVG_BLOCK_") and stripped.endswith("@@"):
            close_lists()
            close_table()
            b_idx = int(stripped.replace("@@SVG_BLOCK_", "").replace("@@", ""))
            out.append(mermaid_blocks[b_idx])
            continue
        if not stripped:
            close_lists()
            close_table()
            continue
        if stripped == "---":
            close_lists()
            close_table()
            out.append("<hr/>")
            continue
        m = re.match(r"^(#{1,4})\s+(.*)$", stripped)
        if m:
            close_lists()
            close_table()
            lvl = len(m.group(1))
            cls = ' class="stage-title"' if lvl == 1 and "ETAPA" in m.group(2) else ""
            out.append(f"<h{lvl}{cls}>{inline_fmt(m.group(2))}</h{lvl}>")
            continue
        if stripped.startswith("> "):
            close_lists()
            close_table()
            out.append(f"<blockquote>{inline_fmt(stripped[2:])}</blockquote>")
            continue
        if stripped.startswith("|") and stripped.endswith("|"):
            close_lists()
            cells = [c.strip() for c in stripped.strip("|").split("|")]
            if all(re.match(r"^:?-{2,}:?$", c) for c in cells):
                continue
            if not in_table:
                in_table = True
                out.append("<table><thead><tr>" + "".join(f"<th>{inline_fmt(c)}</th>" for c in cells) + "</tr></thead><tbody>")
            else:
                out.append("<tr>" + "".join(f"<td>{inline_fmt(c)}</td>" for c in cells) + "</tr>")
            continue
        close_table()
        if stripped.startswith("- "):
            if in_ol:
                out.append("</ol>")
                in_ol = False
            if not in_ul:
                out.append("<ul>")
                in_ul = True
            out.append(f"<li>{inline_fmt(stripped[2:])}</li>")
            continue
        m_ol = re.match(r"^(\d+)\.\s+(.*)$", stripped)
        if m_ol:
            if in_ul:
                out.append("</ul>")
                in_ul = False
            if not in_ol:
                out.append("<ol>")
                in_ol = True
            out.append(f"<li>{inline_fmt(m_ol.group(2))}</li>")
            continue
        close_lists()
        out.append(f"<p>{inline_fmt(stripped)}</p>")

    close_lists()
    close_table()
    return "\n".join(out)


def find_browser() -> Path:
    for candidate in EDGE_CANDIDATES:
        if candidate.exists():
            return candidate
    raise FileNotFoundError("No se encontró Microsoft Edge ni Google Chrome instalado.")


def main() -> int:
    if not MD_PATH.exists():
        print(f"No existe {MD_PATH}", file=sys.stderr)
        return 1
    body = md_to_html(MD_PATH.read_text(encoding="utf-8"))
    full_html = f"""<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"/>
<title>Sistema de Gestión de Ventas y Stock — Pet Shops (v2.0)</title>
<style>
  @page {{ size: A4; margin: 18mm 16mm 18mm 16mm; }}
  body {{ font-family: 'Segoe UI', Arial, sans-serif; font-size: 10.2pt; line-height: 1.48; color: #1e293b; }}
  .doc-header {{ border-bottom: 2px solid #1e3a8a; padding-bottom: 8px; margin-bottom: 16px; display: flex; justify-content: space-between; font-size: 8.5pt; color: #475569; font-weight: 600; }}
  h1 {{ font-size: 17pt; color: #1e3a8a; margin: 18px 0 8px; }}
  h1.stage-title {{ border-top: 2px solid #1e3a8a; border-bottom: 2px solid #1e3a8a; padding: 8px 0; text-align: center; page-break-before: always; margin-top: 24px; }}
  h2 {{ font-size: 13pt; color: #1d4ed8; margin: 16px 0 6px; border-bottom: 1px solid #e2e8f0; padding-bottom: 3px; }}
  h3 {{ font-size: 11pt; color: #0f172a; margin: 12px 0 4px; }}
  p {{ margin: 5px 0 8px; text-align: justify; }}
  ul, ol {{ margin: 4px 0 10px 20px; padding: 0; }}
  li {{ margin-bottom: 3px; }}
  code {{ background: #f1f5f9; padding: 1px 4px; border-radius: 3px; font-family: Consolas, monospace; font-size: 9pt; color: #0f172a; }}
  blockquote {{ background: #eff6ff; border-left: 4px solid #1d4ed8; margin: 10px 0; padding: 8px 12px; font-size: 9.5pt; }}
  table {{ width: 100%; border-collapse: collapse; margin: 10px 0 14px; font-size: 8.8pt; }}
  tr {{ page-break-inside: avoid; }}
  th {{ background: #1e3a8a; color: #ffffff; text-align: left; padding: 6px 8px; font-weight: 600; }}
  td {{ border: 1px solid #cbd5e1; padding: 5px 8px; vertical-align: top; }}
  tr:nth-child(even) td {{ background: #f8fafc; }}
  hr {{ border: none; border-top: 1px solid #cbd5e1; margin: 14px 0; }}
  .diagram-box {{ margin: 14px 0; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px; background: #ffffff; page-break-inside: avoid; }}
  .diagram-title {{ font-size: 10pt; font-weight: 700; color: #1e3a8a; margin-bottom: 8px; text-align: center; }}
</style></head><body>
<div class="doc-header">
  <span>INSTITUTO DE ESTUDIOS SUPERIORES DE SANTA FE | TÉCNICO SUPERIOR EN DESARROLLO DE SOFTWARE</span>
  <span>Práctica Profesionalizante 2 — v2.0</span>
</div>
{body}
</body></html>"""
    HTML_PATH.write_text(full_html, encoding="utf-8")
    browser = find_browser()
    cmd = [
        str(browser),
        "--headless",
        "--disable-gpu",
        "--no-pdf-header-footer",
        f"--print-to-pdf={PDF_PATH}",
        HTML_PATH.resolve().as_uri(),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if res.returncode != 0 or not PDF_PATH.exists():
        print(res.stderr, file=sys.stderr)
        return res.returncode or 1
    print(f"PDF generado correctamente: {PDF_PATH} ({PDF_PATH.stat().st_size} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
