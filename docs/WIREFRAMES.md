# Wireframes y Mapa de Navegación (v2.0)

Los wireframes visuales completos (en formato de pantallas móviles y escritorio web, incluyendo la comparativa entre fuente del sistema `1.0x` y `1.35x`) se encuentran en:

- **Wireframes Visuales (HTML interactivo/imprimible):** [WIREFRAMES.html](./WIREFRAMES.html)
- **Wireframes Visuales (PDF):** [WIREFRAMES.pdf](./WIREFRAMES.pdf)

---

## Mapa de Navegación por Rol (React Native Paper + Expo Router)

```mermaid
flowchart TD
    Login["S01: Iniciar Sesión (CU-02)"] -->|Rol: ENCARGADO| TabsEnc["Bottom Navigation Encargado"]
    Login -->|Rol: ADMINISTRADOR| TabsAdm["Drawer Web / Bottom Navigation Móvil Admin"]

    subgraph Encargado["Flujo Encargado (1 Sucursal)"]
        TabsEnc --> E1["S02: Nueva Venta - POS (CU-03)"]
        E1 -->|Extensión| E1b["S03: Dialog Terminar Bolsa (CU-24)"]
        E1 -->|Historial| E1c["S02b: Ventas de Sucursal (CU-25)"]
        TabsEnc --> E2["S04: Stock de Sucursal (CU-05)"]
        E2 --> E2a["S05: Detalle Producto y Precios (CU-23, CU-06, CU-09)"]
        E2 --> E2b["S06: Ingreso de Mercadería / Inicial (CU-04)"]
        E2 --> E2c["S07: Valorización FIFO (CU-08)"]
        TabsEnc --> E3["S08: Más / Operación"]
        E3 --> E3a["S09: Reporte Mensual Sucursal (CU-07)"]
        E3 --> E3b["S10: Gastos Fijos (CU-11)"]
        E3 --> E3c["S11: Anotaciones (CU-10, CU-15)"]
        E3 --> E3d["S12: Cuenta y Sesión"]
    end

    subgraph Administrador["Flujo Administrador (Multi-Sucursal)"]
        TabsAdm --> A1["S13: Dashboard Consolidado (CU-14, CU-22)"]
        TabsAdm --> A2["S14: Sucursales (CU-12, CU-16, CU-17)"]
        A2 -->|Seleccionar sucursal| A2a["Vista Sucursal: Stock / Precios / Gastos / Reporte"]
        TabsAdm --> A3["S15: Encargados (CU-13, CU-18, CU-19)"]
        TabsAdm --> A4["S16: Reportes Consolidados (CU-20, CU-21, CU-22)"]
        TabsAdm --> A5["S12: Cuenta y Sesión"]
    end
```

## Decisiones de Navegación
- **Fuente del dispositivo:** la app toma automáticamente la escala tipográfica configurada en Android/iOS o navegador (`PixelRatio.getFontScale()`), sin selector manual interno.
- **Encargado:** 3 pestañas inferiores (`Vender`, `Stock`, `Más`) con ícono + etiqueta visible; abre directo en `Vender` (`S02`).
- **Administrador:** navegación lateral fija en Expo Web y 4 pestañas en móvil (`Resumen`, `Sucursales`, `Encargados`, `Reportes`).
