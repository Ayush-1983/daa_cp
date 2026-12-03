import type { Metrics } from './types';
export type MetricKey = 'time'|'ops'|'memory';
export function dominates(a:Metrics,b:Metrics,x:MetricKey,y:MetricKey){return a[x]<=b[x]&&a[y]<=b[y]&&(a[x]<b[x]||a[y]<b[y]);}
export function paretoFront(rows:Metrics[],x:MetricKey,y:MetricKey){return rows.filter(point=>!rows.some(other=>other!==point&&dominates(other,point,x,y)));}
export function dominatorOf(point:Metrics,rows:Metrics[],x:MetricKey,y:MetricKey){return rows.find(other=>other!==point&&dominates(other,point,x,y));}
