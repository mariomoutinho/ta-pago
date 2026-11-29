-- Snapshot aditivo e imutável das cargas efetivamente informadas nas séries realizadas.
-- Sessões antigas permanecem sem cargas; não há inferência a partir da prescrição.
ALTER TABLE "WorkoutCompletion" ADD COLUMN "loads" JSONB NOT NULL DEFAULT '[]';
