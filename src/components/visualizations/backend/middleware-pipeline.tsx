"use client";

import { useMemo, useState } from "react";
import { CodeTrace, StepControls, StepNote, VizFrame, useStepper } from "../viz-kit";
import { ResponseBox, StageList, Toggle, type StageDef, type StageStatus } from "./_shared";

const CODE = `app.use(logger);          // log, then next()
app.use(express.json());  // parse body, next()
app.use(requireAuth);     // 401 or next()
app.post('/orders', (req, res) => {
  const order = orders.create(req.user, req.body);
  res.status(201).json(order);
});
app.use((req, res) => res.status(404).end());
app.use((err, req, res, next) => {
  res.status(500).json({ error: err.message });
});`;

const STAGES: StageDef[] = [
  { id: "logger", title: "logger", detail: "(req, res, next)" },
  { id: "json", title: "express.json()", detail: "(req, res, next)" },
  { id: "auth", title: "requireAuth", detail: "(req, res, next)" },
  { id: "route", title: "POST /orders handler", detail: "(req, res)" },
  { id: "notFound", title: "404 fallback", detail: "(req, res)" },
  { id: "error", title: "error handler", detail: "(err, req, res, next): 4 args" },
];

interface Snap {
  status: Partial<Record<string, StageStatus>>;
  line?: number;
  note: string;
  response?: { code: number; body: string };
}

function buildSteps(authFails: boolean, handlerThrows: boolean): Snap[] {
  const steps: Snap[] = [];
  const st: Partial<Record<string, StageStatus>> = {};
  const push = (note: string, line?: number, response?: Snap["response"]) => steps.push({ status: { ...st }, note, line, response });

  push("POST /orders arrives with a JSON body. Express walks its stack of middleware in registration order.");
  st.logger = "active";
  push("logger prints the method and URL, then calls next() to hand control to the next middleware.", 1);
  st.logger = "done";
  st.json = "active";
  push("express.json() reads the request stream, parses it into req.body, then calls next().", 2);
  st.json = "done";
  st.auth = "active";
  push("requireAuth checks the Authorization header.", 3);

  let response: { code: number; body: string };
  if (authFails) {
    st.auth = "responded";
    response = { code: 401, body: '{"error":"missing token"}' };
    push("No valid token: requireAuth sends res.status(401) and does NOT call next(). The chain short-circuits here.", 3, response);
    st.route = st.notFound = st.error = "skipped";
  } else {
    st.auth = "done";
    st.route = "active";
    push("Token is valid: requireAuth sets req.user and calls next(). The route matches POST /orders.", 5);
    if (handlerThrows) {
      st.route = "error";
      push("orders.create() throws. Express catches it (Express 5 also catches rejected promises) and calls next(err).", 5);
      st.notFound = "skipped";
      st.error = "active";
      push(
        "With an error pending, Express skips every normal (req, res, next) middleware, including the 404 fallback, and jumps to the first 4-argument error handler.",
        9,
      );
      st.error = "responded";
      response = { code: 500, body: '{"error":"db timeout"}' };
      push("The error handler turns the exception into a 500 JSON response.", 10, response);
    } else {
      st.route = "responded";
      response = { code: 201, body: '{"id":42,"items":2}' };
      push("The handler sends res.status(201).json(order) and does not call next(), so the request ends here.", 6, response);
      st.notFound = st.error = "skipped";
    }
  }
  push(
    `Response sent with status ${response.code}. Stages after the one that responded never ran. logger's 'finish' listener can now record the status and duration.`,
    undefined,
    response,
  );
  return steps;
}

export default function MiddlewarePipeline() {
  const [authFails, setAuthFails] = useState(false);
  const [handlerThrows, setHandlerThrows] = useState(false);
  const steps = useMemo(() => buildSteps(authFails, handlerThrows), [authFails, handlerThrows]);
  const stepper = useStepper(steps.length, 1300);
  const s = steps[Math.min(stepper.step, steps.length - 1)];
  const toggles = (
    <>
      <Toggle
        label="Missing token"
        checked={authFails}
        onChange={(v) => {
          setAuthFails(v);
          stepper.reset();
        }}
      />
      <Toggle
        label="Handler throws"
        checked={handlerThrows}
        onChange={(v) => {
          setHandlerThrows(v);
          stepper.reset();
        }}
      />
    </>
  );
  return (
    <VizFrame
      title="Express middleware pipeline"
      description="Each middleware either responds, calls next(), or calls next(err)."
      controls={
        <>
          {toggles}
          <StepControls stepper={stepper} />
        </>
      }
      footer="Order of app.use() matters: middleware runs top to bottom, and error handlers (4 arguments) only run once something calls next(err) or throws."
    >
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <StageList stages={STAGES} status={s.status} label="Middleware stack" />
          {s.response ? (
            <ResponseBox code={s.response.code} body={s.response.body} />
          ) : (
            <p className="rounded-md border border-dashed border-line px-3 py-2 text-xs text-muted">No response sent yet.</p>
          )}
        </div>
        <CodeTrace code={CODE} activeLine={s.line} className="min-w-0 self-start" />
      </div>
      <StepNote>{s.note}</StepNote>
    </VizFrame>
  );
}
