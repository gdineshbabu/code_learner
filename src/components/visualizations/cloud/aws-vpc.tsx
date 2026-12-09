"use client";

import { useState } from "react";
import { Lane, Segmented, StepControls, StepNote, VizFrame, useStepper } from "../viz-kit";
import { cn } from "@/lib/utils";
import { Packet, Pill, SvgEdge, SvgNode, SvgRegion, Toggle, type Tone } from "./_shared";

type NodeId = "internet" | "igw" | "alb" | "nat" | "appA" | "appB" | "dbA" | "dbB";
type Scenario = "inbound" | "egress" | "db-internet" | "app-db";

const POS: Record<NodeId, [number, number]> = {
  internet: [320, 22],
  igw: [320, 76],
  alb: [320, 158],
  nat: [120, 158],
  appA: [170, 238],
  appB: [470, 238],
  dbA: [170, 314],
  dbB: [470, 314],
};

interface Route {
  dest: string;
  target: string;
}
interface Hop {
  at: NodeId;
  note: string;
  check?: { label: string; ok: boolean };
  table?: { name: string; routes: Route[]; match: number };
}

const PUBLIC_RT = (match: number) => ({ name: "rtb-public", routes: [{ dest: "10.0.0.0/16", target: "local" }, { dest: "0.0.0.0/0", target: "igw-1" }], match });
const APP_RT = (nat: boolean, match: number) => ({
  name: "rtb-private-app",
  routes: nat ? [{ dest: "10.0.0.0/16", target: "local" }, { dest: "0.0.0.0/0", target: "nat-a" }] : [{ dest: "10.0.0.0/16", target: "local" }],
  match,
});
const DB_RT = (match: number) => ({ name: "rtb-private-db", routes: [{ dest: "10.0.0.0/16", target: "local" }], match });

function buildHops(s: Scenario, nat: boolean, dbRule: boolean): Hop[] {
  switch (s) {
    case "inbound":
      return [
        { at: "internet", note: "A browser resolves the ALB's DNS name to its public IPs and sends HTTPS (TCP 443)." },
        { at: "igw", note: "The Internet Gateway translates the ALB node's public IP to its private IP (10.0.1.x) and hands the packet into the VPC.", check: { label: "public NACL inbound 443", ok: true } },
        { at: "alb", note: "The ALB's security group allows 443 from 0.0.0.0/0. The ALB terminates TLS and picks a healthy target.", check: { label: "sg-alb: 443 from 0.0.0.0/0", ok: true } },
        { at: "appB", note: "ALB → app is VPC-internal traffic: the 'local' route (10.0.0.0/16) delivers it. The app SG only accepts 8080 from sg-alb, not from the internet.", check: { label: "sg-app: 8080 from sg-alb", ok: true }, table: PUBLIC_RT(0) },
        { at: "alb", note: "The response goes back automatically: security groups are stateful. NACLs are stateless, so their outbound rules must allow ephemeral ports 1024-65535.", check: { label: "NACL outbound ephemeral", ok: true } },
        { at: "internet", note: "The response leaves through the IGW (public route 0.0.0.0/0 → igw). The app servers never had public IPs.", table: PUBLIC_RT(1) },
      ];
    case "egress":
      return [
        { at: "appA", note: "The app in a private subnet calls an external API (e.g. a payment provider) on 443." },
        nat
          ? { at: "nat", note: "The private route table's default route points to the NAT Gateway in the public subnet of the same AZ.", table: APP_RT(true, 1) }
          : { at: "appA", note: "No route matches 0.0.0.0/0. Only 'local' exists, so the packet is dropped. Private subnets need a NAT Gateway for outbound internet access.", check: { label: "route to 0.0.0.0/0", ok: false }, table: APP_RT(false, -1) },
        ...(nat
          ? ([
              { at: "igw", note: "The NAT rewrites the source to its Elastic IP. Its subnet's route table sends 0.0.0.0/0 to the IGW.", table: PUBLIC_RT(1) },
              { at: "internet", note: "The API sees the NAT's Elastic IP, not the app's 10.0.x.x address. Replies come back to the NAT, which forwards them to the app." },
              { at: "appA", note: "Inbound connections initiated from the internet still cannot reach the app: NAT only allows return traffic for connections that started inside." },
            ] satisfies Hop[])
          : []),
      ];
    case "db-internet":
      return [
        { at: "internet", note: "An attacker tries to connect to the database on 5432." },
        { at: "igw", note: "The DB has no public IP, so there is no address the IGW could translate to it. The IGW only maps public IPs that exist in the VPC.", check: { label: "public IP on DB ENI", ok: false } },
        { at: "dbA", note: "Even with a public IP, the DB subnet's route table has no route to the IGW, and sg-db only allows 5432 from sg-app. Defence in depth: three independent layers block it.", check: { label: "sg-db: 5432 from internet", ok: false }, table: DB_RT(-1) },
      ];
    case "app-db":
      return [
        { at: "appA", note: "The app opens a connection to the RDS endpoint, which resolves to the primary's private IP in AZ-a." },
        { at: "dbA", note: dbRule ? "The 'local' route delivers the packet. sg-db allows 5432 with source sg-app (an SG reference, not an IP range), so it is accepted." : "The route exists, but sg-db has no rule allowing 5432 from sg-app. Security groups deny by default, so the connection times out.", check: { label: "sg-db: 5432 from sg-app", ok: dbRule }, table: APP_RT(nat, 0) },
        ...(dbRule ? ([{ at: "appA", note: "Rows return over the same connection. The standby in AZ-b only receives synchronous replication, never client traffic." }] satisfies Hop[]) : []),
      ];
  }
}

const SCENARIOS: { value: Scenario; label: string }[] = [
  { value: "inbound", label: "Internet → ALB → app" },
  { value: "egress", label: "App → internet (NAT)" },
  { value: "db-internet", label: "Internet → DB" },
  { value: "app-db", label: "App → DB" },
];

export default function AwsVpc() {
  const [scenario, setScenario] = useState<Scenario>("inbound");
  const [nat, setNat] = useState(true);
  const [dbRule, setDbRule] = useState(true);
  const hops = buildHops(scenario, nat, dbRule);
  const stepper = useStepper(hops.length, 1500);
  const step = Math.min(stepper.step, hops.length - 1);
  const hop = hops[step];
  const failed = hops.slice(0, step + 1).some((h) => h.check && !h.check.ok);
  const visited = new Set(hops.slice(0, step + 1).map((h) => h.at));
  const lastTable = [...hops.slice(0, step + 1)].reverse().find((h) => h.table)?.table;

  const pick = (s: Scenario) => {
    setScenario(s);
    stepper.reset();
  };
  const tone = (id: NodeId): Tone => {
    if (id === "nat" && !nat) return "off";
    if (id === hop.at) return failed ? "bad" : "active";
    return visited.has(id) ? "ok" : "default";
  };
  const edgeOn = (a: NodeId, b: NodeId) => {
    for (let i = 1; i <= step; i++) {
      const p = hops[i - 1].at;
      const q = hops[i].at;
      if ((p === a && q === b) || (p === b && q === a)) return true;
    }
    return false;
  };
  const edges: [NodeId, NodeId][] = [
    ["internet", "igw"],
    ["igw", "alb"],
    ["igw", "nat"],
    ["alb", "appA"],
    ["alb", "appB"],
    ["appA", "nat"],
    ["appA", "dbA"],
    ...(scenario === "db-internet" ? ([["igw", "dbA"]] as [NodeId, NodeId][]) : []),
  ];

  return (
    <VizFrame
      title="VPC packet tracer"
      description="Two AZs, public and private subnets. Pick a flow and follow each hop through routes, NACLs and security groups."
      controls={<StepControls stepper={stepper} label="Packet hops" />}
      footer={
        <span>
          Public subnet = its route table has <code className="font-mono text-xs">0.0.0.0/0 → igw</code>. Private subnets reach out via NAT and are never reachable inbound.
        </span>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="max-w-full overflow-x-auto">
          <Segmented label="Traffic scenario" value={scenario} onChange={pick} options={SCENARIOS} />
        </div>
        <Toggle checked={nat} onChange={(v) => { setNat(v); stepper.reset(); }} label="NAT Gateway deployed" />
        <Toggle checked={dbRule} onChange={(v) => { setDbRule(v); stepper.reset(); }} label="sg-db allows sg-app:5432" />
      </div>
      <div className="grid gap-3 lg:grid-cols-[1fr_15rem]">
        <svg viewBox="0 0 640 356" className="w-full" role="img" aria-label={`VPC diagram, current hop at ${hop.at}`}>
          <SvgRegion x={14} y={98} w={612} h={254} label="VPC 10.0.0.0/16" dashed={false} />
          <SvgRegion x={24} y={114} w={290} h={232} label="AZ-a" />
          <SvgRegion x={326} y={114} w={290} h={232} label="AZ-b" />
          <SvgRegion x={32} y={128} w={576} h={58} label="public subnets 10.0.1.0/24 · 10.0.2.0/24" tone="public" />
          <SvgRegion x={32} y={206} w={576} h={60} label="private app subnets" tone="private" />
          <SvgRegion x={32} y={284} w={576} h={56} label="private db subnets" tone="private" />
          {edges.map(([a, b]) => (
            <SvgEdge key={a + b} from={POS[a]} to={POS[b]} active={edgeOn(a, b)} bad={failed && edgeOn(a, b) && (b === hop.at || a === hop.at)} />
          ))}
          <SvgNode {...xy("internet")} label="Internet" tone={tone("internet")} />
          <SvgNode {...xy("igw")} label="IGW" sub="igw-1" tone={tone("igw")} />
          <SvgNode {...xy("alb")} w={120} label="ALB" sub="spans both AZs" tone={tone("alb")} />
          <SvgNode {...xy("nat")} label="NAT GW" sub={nat ? "EIP 3.9.x.x" : "not deployed"} tone={tone("nat")} />
          <SvgNode {...xy("appA")} label="App (a)" sub="sg-app" tone={tone("appA")} />
          <SvgNode {...xy("appB")} label="App (b)" sub="sg-app" tone={tone("appB")} />
          <SvgNode {...xy("dbA")} label="RDS primary" sub="sg-db" tone={tone("dbA")} />
          <SvgNode {...xy("dbB")} label="RDS standby" sub="sync replica" tone="off" />
          <Packet x={POS[hop.at][0]} y={POS[hop.at][1] - 22} bad={failed} />
        </svg>
        <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
          <Lane title="Route table" className="flex-1" hint={lastTable?.name}>
            {lastTable ? (
              lastTable.routes.map((r, i) => (
                <div key={r.dest} className={cn("flex justify-between rounded px-2 py-1 font-mono text-[11px]", i === lastTable.match ? "bg-accent-soft text-accent" : "text-fg-2")}>
                  <span>{r.dest}</span>
                  <span>{r.target}</span>
                </div>
              ))
            ) : (
              <span className="text-xs text-muted">No route lookup yet.</span>
            )}
            {lastTable && lastTable.match < 0 && <span className="text-[11px] text-danger">No matching route: packet dropped.</span>}
          </Lane>
          <Lane title="Checks so far" className="flex-1">
            {hops.slice(0, step + 1).filter((h) => h.check).length === 0 && <span className="text-xs text-muted">None yet.</span>}
            {hops.slice(0, step + 1).map((h, i) => h.check && (
              <div key={i} className="flex items-center justify-between gap-2 text-[11px] text-fg-2">
                <span className="font-mono">{h.check.label}</span>
                <Pill tone={h.check.ok ? "ok" : "bad"}>{h.check.ok ? "allow" : "deny"}</Pill>
              </div>
            ))}
          </Lane>
        </div>
      </div>
      <StepNote>
        <span className="font-semibold text-fg">Hop {step + 1}: </span>
        {hop.note}
      </StepNote>
    </VizFrame>
  );
}

function xy(id: NodeId) {
  return { x: POS[id][0], y: POS[id][1] };
}
