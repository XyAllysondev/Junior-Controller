import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProvedorAvisos } from './components/ui';
import { ProvedorLookups } from './lib/dados';
import { ProvedorAdmin } from './lib/admin';
import { Painel } from './pages/Painel';
import { Requisicao } from './pages/Requisicao';
import { Reparos } from './pages/Reparos';
import { Ips } from './pages/Ips';
import { Senhas } from './pages/Senhas';
import { TaTurnos } from './pages/TaTurnos';
import { RelatorioTurno } from './pages/RelatorioTurno';
import { Cadastros } from './pages/Cadastros';

export default function App() {
  return (
    <BrowserRouter>
      <ProvedorAvisos>
        <ProvedorAdmin>
          <ProvedorLookups>
          <Layout>
            <Routes>
              <Route path="/" element={<Painel />} />
              <Route path="/requisicao" element={<Requisicao />} />
              <Route path="/reparos" element={<Reparos />} />
              {/* Endereço antigo: as paradas agora ficam no relatório. */}
              <Route path="/ocorrencias" element={<Navigate to="/relatorio" replace />} />
              <Route path="/ta" element={<TaTurnos />} />
              <Route path="/relatorio" element={<RelatorioTurno />} />
              <Route path="/ips" element={<Ips />} />
              <Route path="/senhas" element={<Senhas />} />
              <Route path="/cadastros" element={<Cadastros />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
          </ProvedorLookups>
        </ProvedorAdmin>
      </ProvedorAvisos>
    </BrowserRouter>
  );
}
