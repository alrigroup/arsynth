/*
 * Copyright (c) 2026 ALRIGROUP and its affiliates.
 * Engineered and maintained by ALRI Development.
 *
 * This code is licensed under the ARGLR - ALRI GROUP LICENSE RESERVED
 * found in the LICENSE file in the root directory of this source tree
 * and at: https://github.com/alrigroup/licenses
 */

/**
 * Extrai o ID do usuário de uma menção (<@123...>), menção com apelido (<@!123...>),
 * ID numérico puro, ou usa o próprio autor caso omitido ou literal '@usuario'
 */
function resolveUserId(arg, defaultUserId) {
  if (!arg) return defaultUserId;
  const match = arg.match(/^<@!?(\d+)>$/);
  if (match) return match[1];
  if (/^\d{17,20}$/.test(arg)) return arg;
  // Se o usuário digitou literalmente '@usuario' ou similar sem menção real, usa o autor
  return defaultUserId;
}

module.exports = {
  resolveUserId
};
