import type { RequestHandler } from "express";
import type { ZodType } from "zod";

type Schemas = { body?: ZodType; query?: ZodType; params?: ZodType };

/**
 * Validates request parts with Zod. Parsed values are stored on res.locals.validated
 * so controllers read typed, sanitised input instead of raw req data.
 */
export function validate(schemas: Schemas): RequestHandler {
  return (req, res, next) => {
    res.locals.validated = {
      body: schemas.body ? schemas.body.parse(req.body) : undefined,
      query: schemas.query ? schemas.query.parse(req.query) : undefined,
      params: schemas.params ? schemas.params.parse(req.params) : undefined,
    };
    next();
  };
}
