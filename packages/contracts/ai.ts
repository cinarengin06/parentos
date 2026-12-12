export interface AIProvider { generate(input: string): Promise<{actions: unknown[]}> }
export class MockProvider implements AIProvider { async generate(_input:string){return {actions:[]};} }
export function validGrade(value:number):boolean{return Number.isInteger(value)&&value>=1&&value<=8;}
