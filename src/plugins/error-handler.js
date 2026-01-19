import fp from 'fastify-plugin';

function inferErrorCode(error) {
  if (error.validation) return 'VALIDATION_ERROR';
  if (error.statusCode === 404) return 'NOT_FOUND';
  if (error.statusCode === 415) return 'UNSUPPORTED_MEDIA_TYPE';
  return 'INTERNAL_ERROR';
}

async function errorHandlerPlugin(fastify) {
  fastify.setErrorHandler((error, req, reply) => {
    const status = error.statusCode && Number.isInteger(error.statusCode) ? error.statusCode : 500;
    const code = error.code && typeof error.code === 'string' ? error.code : inferErrorCode(error);

    const payload = {
      error: {
        code,
        message: status >= 500 ? 'Internal server error' : error.message,
        status,
        request_id: req.id,
        details: undefined
      }
    };

    if (error.validation) {
      payload.error.details = {
        validation: error.validation.map((v) => ({
          instancePath: v.instancePath,
          schemaPath: v.schemaPath,
          message: v.message,
          params: v.params
        }))
      };
    }

    if (status >= 500) {
      req.log.error({ err: error }, 'Unhandled error');
    }

    reply.code(status).send(payload);
  });

  fastify.setNotFoundHandler((req, reply) => {
    reply.code(404).send({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
        status: 404,
        request_id: req.id,
        details: {
          method: req.method,
          path: req.url
        }
      }
    });
  });
}

export default fp(errorHandlerPlugin);
