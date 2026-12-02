import { useEffect, useState } from 'react'
import {
  Bell,
  LogOut,
  PiggyBank,
  Plus,
  ReceiptText,
  TrendingDown,
  Wallet,
} from 'lucide-react'
import { fetchTransactions } from '../services/transactions'
import type { Transaction, UserSession } from '../types/finance'

interface DashboardScreenProps {
  session: UserSession
  onLogout: () => void
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
  }).format(amount)
}

export function DashboardScreen({ session, onLogout }: DashboardScreenProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    fetchTransactions()
      .then((items) => {
        if (active) {
          setTransactions(items)
          setLoadError(null)
        }
      })
      .catch((err) => {
        if (active) {
          const message =
            err instanceof Error
              ? err.message
              : 'No se pudieron cargar las transacciones.'
          setLoadError(message)
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  const totalSpent = transactions
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0)

  return (
    <div className="dashboard-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-brand">
            <div className="topbar-brand-icon" aria-hidden="true">
              <Wallet size={18} />
            </div>
            <span>Centavo</span>
          </div>

          <div className="topbar-actions">
            <span className="user-pill" title={session.email}>
              {session.displayName}
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onLogout}
            >
              <LogOut size={16} aria-hidden="true" />
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>

      <main className="dashboard-main">
        <section className="dashboard-header">
          <div>
            <h1 className="dashboard-title">Resumen financiero</h1>
            <p className="dashboard-subtitle">
              Hola, {session.displayName}. Aquí tienes el estado actual de tus
              movimientos.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled
            title="Disponible al conectar transactions-service"
          >
            <Plus size={16} aria-hidden="true" />
            Nueva transacción
          </button>
        </section>

        <section className="kpi-grid" aria-label="Indicadores principales">
          <article className="kpi-card">
            <div className="kpi-label">
              <span>Gastos del mes</span>
              <TrendingDown size={18} aria-hidden="true" />
            </div>
            <p className="kpi-value">{formatCurrency(totalSpent)}</p>
          </article>

          <article className="kpi-card">
            <div className="kpi-label">
              <span>Presupuesto disponible</span>
              <PiggyBank size={18} aria-hidden="true" />
            </div>
            <p className="kpi-value">{formatCurrency(0)}</p>
          </article>

          <article className="kpi-card">
            <div className="kpi-label">
              <span>Alertas activas</span>
              <Bell size={18} aria-hidden="true" />
            </div>
            <p className="kpi-value">0</p>
          </article>
        </section>

        <section className="panel" aria-labelledby="transactions-heading">
          <div className="panel-header">
            <h2 id="transactions-heading" className="panel-title">
              Transacciones recientes
            </h2>
            <span className="panel-meta">
              {transactions.length} movimientos registrados
            </span>
          </div>

          {isLoading ? (
            <div className="empty-state" role="status">
              <p className="empty-description">Cargando transacciones...</p>
            </div>
          ) : loadError ? (
            <div className="empty-state" role="alert">
              <p className="empty-title">No se pudo cargar el listado</p>
              <p className="empty-description">{loadError}</p>
            </div>
          ) : transactions.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon" aria-hidden="true">
                <ReceiptText size={26} />
              </div>
              <h3 className="empty-title">Aún no tienes transacciones</h3>
              <p className="empty-description">
                Tu listado de transacciones está vacío. Cuando registres gastos
                o ingresos, aparecerán aquí con su categoría, fecha y monto.
              </p>
            </div>
          ) : (
            <ul aria-label="Listado de transacciones">
              {transactions.map((tx) => (
                <li key={tx.id}>
                  {tx.description} — {formatCurrency(tx.amount)}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}
