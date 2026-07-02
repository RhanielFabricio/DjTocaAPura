-- Tabela principal de sugestões
CREATE TABLE sugestoes (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    musica VARCHAR(255) NOT NULL,
    artista VARCHAR(255) NOT NULL,
    nome_usuario VARCHAR(255),
    link VARCHAR(500),
    votos INTEGER DEFAULT 0,
    obtida BOOLEAN DEFAULT FALSE,
    tocada BOOLEAN DEFAULT FALSE,
    data_sugestao TIMESTAMP DEFAULT NOW()
);
