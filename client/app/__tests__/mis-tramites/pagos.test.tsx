import {render,screen} from "@testing-library/react";
import MediosPago from "../../components/MediosPago";
beforeEach(()=>{global.fetch=jest.fn((url:string)=>Promise.resolve({ok:true,json:async()=>String(url).includes("/medios")?[{modalidad:"yape",disponible:false,mensaje:"no disponible"}]:[]} as Response));});
test("muestra medios institucionales que aún no están disponibles",async()=>{render(<MediosPago solicitudId={4}/>);expect(await screen.findByText(/Yape:/)).toBeInTheDocument();expect(screen.getByText(/no disponible/)).toBeInTheDocument();});
