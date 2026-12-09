"use client";

import { useMemo, useState } from "react";
import { CodeTrace, Segmented, StepControls, StepNote, VizFrame, useStepper } from "../viz-kit";
import { ResponseBox, StageList, type StageDef, type StageStatus } from "./_shared";

const CODE = `@Controller('orders')
@UseGuards(AuthGuard)
@UseInterceptors(TimingInterceptor)
export class OrdersController {
  @Post()
  create(@Body(ValidationPipe) dto: CreateOrderDto) {
    return this.orders.create(dto);
  }
}`;

const STAGES: StageDef[] = [
  { id: "mw", title: "Middleware", detail: "helmet(), cors(), logger" },
  { id: "guard", title: "Guard", detail: "AuthGuard.canActivate()" },
  { id: "icBefore", title: "Interceptor (before)", detail: "TimingInterceptor: start = now()" },
  { id: "pipe", title: "Pipe", detail: "ValidationPipe on @Body()" },
  { id: "handler", title: "Route handler", detail: "OrdersController.create()" },
  { id: "icAfter", title: "Interceptor (after)", detail: "next.handle().pipe(map(...))" },
  { id: "filter", title: "Exception filter", detail: "HttpExceptionFilter / built-in" },
];

type Scenario = "ok" | "guard" | "pipe" | "handler";

interface Snap {
  status: Partial<Record<string, StageStatus>>;
  line?: number;
  note: string;
  response?: { code: number; body: string };
}

function buildSteps(sc: Scenario): Snap[] {
  const steps: Snap[] = [];
  const st: Partial<Record<string, StageStatus>> = {};
  const push = (note: string, line?: number, response?: Snap["response"]) => steps.push({ status: { ...st }, note, line, response });
  const fail = (failed: string, skip: string[], code: number, body: string, filterNote: string, line?: number) => {
    for (const id of skip) st[id] = "skipped";
    st.filter = "active";
    push(filterNote, line);
    st.filter = "responded";
    const response = { code, body };
    push(
      `The filter serialises the exception into a ${code} response. ${failed} never reached the handler's return value.`,
      undefined,
      response,
    );
  };

  push("POST /orders arrives. Nest runs a fixed sequence of layers around your controller method.");
  st.mw = "active";
  push("Middleware runs first (Express/Fastify level). It sees the raw req/res but has no idea which handler will run.");
  st.mw = "done";
  st.guard = "active";
  push("Guards run next. They know the ExecutionContext (controller + handler) and decide: may this request proceed?", 2);

  if (sc === "guard") {
    st.guard = "error";
    push("canActivate() returns false, so Nest throws ForbiddenException. Interceptors, pipes and the handler are all skipped.", 2);
    fail(
      "The request",
      ["icBefore", "pipe", "handler", "icAfter"],
      403,
      '{"statusCode":403,"message":"Forbidden resource"}',
      "The exception bubbles to the exception filter layer (yours, or Nest's built-in global filter).",
    );
    return steps;
  }
  st.guard = "done";
  st.icBefore = "active";
  push("Interceptor code before next.handle() runs. It wraps everything after it, like an onion.", 3);
  st.icBefore = "done";
  st.pipe = "active";
  push(
    "Pipes transform and validate handler arguments. ValidationPipe turns the JSON body into a CreateOrderDto and runs class-validator.",
    6,
  );

  if (sc === "pipe") {
    st.pipe = "error";
    push("Validation fails (quantity must be positive), so the pipe throws BadRequestException. The handler never runs.", 6);
    st.icAfter = "error";
    push("The interceptor's observable errors instead of emitting: map() is skipped (catchError could intercept it here).", 3);
    fail(
      "The bad body",
      ["handler"],
      400,
      '{"statusCode":400,"message":["quantity must be a positive number"]}',
      "The exception filter catches BadRequestException.",
    );
    return steps;
  }
  st.pipe = "done";
  st.handler = "active";
  push("Arguments are valid, so the controller method runs with a typed dto.", 7);

  if (sc === "handler") {
    st.handler = "error";
    push("this.orders.create() throws a plain Error (say, a database timeout).", 7);
    st.icAfter = "error";
    push("The error flows back through the interceptor as an error notification; its map() does not run.", 3);
    fail(
      "The failure",
      [],
      500,
      '{"statusCode":500,"message":"Internal server error"}',
      "No filter handles a plain Error specifically, so the built-in global filter catches it and hides the details.",
    );
    return steps;
  }
  st.handler = "done";
  st.icAfter = "active";
  push(
    "The handler returns a value. The interceptor's code after next.handle() runs: map() can reshape the result and log the elapsed time.",
    3,
  );
  st.icAfter = "done";
  st.filter = "skipped";
  const response = { code: 201, body: '{"data":{"id":42},"tookMs":12}' };
  push("Nest serialises the value with status 201 (the default for @Post). Exception filters were not needed.", undefined, response);
  return steps;
}

const OPTIONS: { value: Scenario; label: string }[] = [
  { value: "ok", label: "Happy path" },
  { value: "guard", label: "Guard denies" },
  { value: "pipe", label: "Pipe rejects" },
  { value: "handler", label: "Handler throws" },
];

export default function NestRequestPipeline() {
  const [scenario, setScenario] = useState<Scenario>("ok");
  const steps = useMemo(() => buildSteps(scenario), [scenario]);
  const stepper = useStepper(steps.length, 1400);
  const s = steps[Math.min(stepper.step, steps.length - 1)];
  const picker = (
    <Segmented
      label="Scenario"
      value={scenario}
      onChange={(v) => {
        setScenario(v);
        stepper.reset();
      }}
      options={OPTIONS}
    />
  );
  return (
    <VizFrame
      title="NestJS request pipeline"
      description="Middleware, then guards, interceptors, pipes, handler, interceptors again, with exception filters catching anything thrown."
      controls={
        <>
          {picker}
          <StepControls stepper={stepper} />
        </>
      }
      footer="Rule of thumb: guards decide whether a request may run, pipes decide whether its input is valid, interceptors wrap the handler on both sides, filters turn exceptions into responses."
    >
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <StageList stages={STAGES} status={s.status} label="Nest request pipeline" />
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
