# DESIGN.md — Lineamientos de Interfaz y Experiencia

> Estado: **Base inicial** (se completará con tokens y sistema de componentes antes de iniciar el desarrollo de pantallas en Expo).

## 1. Plataforma y Enfoque Híbrido
- **Framework:** React Native + Expo (compilación nativa Android/iOS y Expo Web).
- **Dos modos de uso diferenciados:**
  - **Modo Punto de Venta (Encargado):** optimizado para operación con una mano en móvil o tablet, foco en velocidad (< 1 minuto por venta), búsqueda rápida de productos, selector claro de formato (`BOLSA` vs `KG`) y acción explícita de **"Terminar bolsa"** cuando corresponda.
  - **Modo Panel de Administración (Administrador):** responsive (Web desktop + móvil), con selector global de sucursal y vista consolidada multi-sucursal (métricas, alertas de stock bajo, rentabilidad neta).

## 2. Principios de Diseño (Anti-Fricción)
Basado en el relevamiento de la entrevista:
- **Cero formularios bloqueantes:** evitar campos obligatorios innecesarios en el flujo diario de ventas e ingresos.
- **Claridad numérica:** mostrar siempre la unidad explícita (`kg` vs `bolsas`), precio unitario y margen proyectado antes de confirmar un cambio de precio.
- **Alertas accionables:** el estado `stock_bajo` y la rentabilidad negativa deben distinguirse por color, ícono y texto (no solo por color, para cumplir accesibilidad).

## 3. Estándares de Accesibilidad y Calidad
- Contraste mínimo WCAG 2.2 AA en textos y controles.
- Estados de foco visibles (`focus-visible`) en navegación web por teclado.
- Soporte para `prefers-reduced-motion` en transiciones.
- Validación de formularios en cliente con mensajes claros en español y revalidación estricta en backend.
