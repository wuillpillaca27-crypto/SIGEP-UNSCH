"use client";
import {useEffect,useState} from "react";
import {solicitudes,type Solicitud} from "../../grados-titulos/solicitudes-api";
import MediosPago from "../../components/MediosPago";
export default function PagosPage(){const [items,setItems]=useState<Solicitud[]>([]);useEffect(()=>{void solicitudes.listar().then(r=>setItems(r.datos||[]))},[]);return <main className="content"><h1>Medios de pago</h1>{items.map(s=><MediosPago key={s.id} solicitudId={s.id}/>)}</main>}
