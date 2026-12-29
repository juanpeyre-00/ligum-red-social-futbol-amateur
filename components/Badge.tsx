import { Pill } from './ui/Pill';
export function Badge({ label, tone = 'neutral' }: { label: string; tone?: 'primary' | 'neutral' | 'warning' | 'danger' }) { return <Pill label={label} variant={tone === 'primary' ? 'green' : tone === 'warning' ? 'yellow' : tone === 'danger' ? 'red' : 'dim'} />; }
