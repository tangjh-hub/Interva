import {build} from 'vite'
await build({publicDir:false,build:{emptyOutDir:false,outDir:'dist/ui',lib:{entry:'galaxy/main.js',formats:['iife'],name:'IntervaGalaxy',fileName:()=> 'cluster.js'}}})
