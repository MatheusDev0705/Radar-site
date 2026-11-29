/**
 * Zod sem geração de código: a política de conteúdo das telas proíbe `eval`, e o
 * teste que o Zod faz para saber se pode usá-lo conta como violação. Os esquemas que
 * chegam ao navegador devem importar o `z` daqui.
 */
import { z } from "zod";

z.config({ jitless: true });

export { z };
