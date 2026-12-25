import { Home, ListChecks } from 'lucide-react'
import { ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Companion } from '../components/companion/Companion'

export function NotFoundPage() {
  return (
    <div className="page not-found-page">
      <Card radius="lg" padding="lg" className="not-found">
        <Companion mood="thinking" size="lg" alt="Momo looking puzzled" />
        <p className="eyebrow">404 · Off the path</p>
        <h1 className="page-title">This page wandered off.</h1>
        <p className="not-found__desc">
          The address you followed doesn’t exist in ToDoom — maybe a typo, or a page that hasn’t been planted yet.
          Momo suggests heading back to something familiar.
        </p>
        <div className="not-found__actions">
          <ButtonLink to="/home" variant="primary" iconLeft={<Home size={16} />}>
            Back to Home
          </ButtonLink>
          <ButtonLink to="/habits" variant="secondary" iconLeft={<ListChecks size={16} />}>
            Browse habits
          </ButtonLink>
        </div>
      </Card>
    </div>
  )
}
