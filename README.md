# Centavo

**Centavo** es una aplicación de finanzas personales para uso individual enfocada en el registro de gastos, la gestión de presupuestos y las alertas de sobregasto.

El proyecto está organizado como un **monorepo** con un frontend y cinco microservicios independientes, cada uno en su propia carpeta.

## Estructura del monorepo

```text
centavo/
├── frontend/               # Dashboard web para el usuario
├── auth-service/           # Autenticación y gestión de sesión
├── transactions-service/   # Registro y categorización de gastos
├── budgets-service/        # Gestión de presupuestos y cálculo de límites
├── notifications-service/  # Alertas de sobregasto y notificaciones
├── reports-service/        # Generación de reportes automáticos
└── README.md
```

## Propósito de cada pieza

### `frontend` (Dashboard)
Interfaz web principal desde la cual el usuario consulta su resumen financiero, registra y categoriza gastos, configura presupuestos por categoría o período, visualiza reportes y recibe alertas de sobregasto.

### `auth-service`
Microservicio encargado de la autenticación del usuario, emisión y validación de tokens de sesión y protección del acceso al resto de los servicios.

### `transactions-service`
Microservicio responsable de registrar, consultar, editar y categorizar los movimientos y gastos del usuario (por ejemplo: alimentación, transporte, servicios, ocio).

### `budgets-service`
Microservicio que administra los presupuestos definidos por el usuario, evalúa el gasto acumulado frente a los límites configurados y detecta cuando se acerca o supera un umbral de sobregasto.

### `notifications-service`
Microservicio encargado de generar y despachar alertas (por ejemplo, avisos de sobregasto o proximidad al límite del presupuesto) a partir de los eventos emitidos por el sistema.

### `reports-service`
Microservicio dedicado a consolidar datos de gastos y presupuestos para generar reportes periódicos automáticos (resúmenes semanales o mensuales, distribución por categoría y evolución del gasto).

## Diagrama de arquitectura

```mermaid
flowchart TD
    U["Usuario"] --> FE["frontend (Dashboard)"]

    subgraph Backend["Microservicios"]
        AUTH["auth-service"]
        TX["transactions-service"]
        BUD["budgets-service"]
        NOTIF["notifications-service"]
        REP["reports-service"]
    end

    FE --> AUTH
    FE --> TX
    FE --> BUD
    FE --> REP
    FE --> NOTIF

    TX -->|"Gasto"| BUD
    BUD -->|"Sobregasto"| NOTIF
    TX & BUD -->|"Datos"| REP
```
