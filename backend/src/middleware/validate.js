const { AppError } = require('./errorHandler');

/**
 * Validates req[source] against a Zod schema and attaches parsed data to req[source].
 */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new AppError(400, 'VALIDATION_ERROR', 'Validation failed.', details));
    }

    req[source] = result.data;
    return next();
  };
}

module.exports = validate;
