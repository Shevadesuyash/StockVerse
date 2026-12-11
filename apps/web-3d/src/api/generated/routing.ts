export interface paths {
    "/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Service health */
        get: operations["health"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/matrix": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Get road durations and distances for coordinate pairs */
        post: operations["createMatrix"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/plan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Assign delivery jobs to vehicles and plan feasible routes */
        post: operations["createPlan"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        HealthResponse: {
            /** @constant */
            status: "ok";
        };
        /** @description Longitude and latitude in WGS84 order. */
        Coordinate: [
            number,
            number
        ];
        MatrixRequest: {
            coords: components["schemas"]["Coordinate"][];
        };
        MatrixResponse: {
            durations: number[][];
            distances: number[][];
        };
        TimeWindow: {
            start: number;
            end: number;
        };
        Vehicle: {
            id: string;
            capacity: number;
            shift: components["schemas"]["TimeWindow"];
        };
        Job: {
            id: string;
            loc: components["schemas"]["Coordinate"];
            demand: number;
            window?: components["schemas"]["TimeWindow"] | null;
        };
        PlanRequest: {
            depot: components["schemas"]["Coordinate"];
            vehicles: components["schemas"]["Vehicle"][];
            jobs: components["schemas"]["Job"][];
            /** @default 250 */
            maxRuntimeMs: number;
        };
        Stop: {
            jobId: string;
            loc: components["schemas"]["Coordinate"];
        };
        LineString: {
            /** @constant */
            type: "LineString";
            coordinates: components["schemas"]["Coordinate"][];
        };
        VehicleRoute: {
            vehicleId: string;
            stops: components["schemas"]["Stop"][];
            geometry: components["schemas"]["LineString"];
            etaPerStop: number[];
            totalKm: number;
        };
        PlanResponse: {
            routes: components["schemas"]["VehicleRoute"][];
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    health: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Service is healthy */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HealthResponse"];
                };
            };
        };
    };
    createMatrix: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MatrixRequest"];
            };
        };
        responses: {
            /** @description Duration seconds and distance meters in row-major matrices */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MatrixResponse"];
                };
            };
            /** @description Invalid coordinates or matrix size */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    createPlan: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PlanRequest"];
            };
        };
        responses: {
            /** @description Feasible vehicle routes with ETAs, geometry, and distance */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PlanResponse"];
                };
            };
            /** @description Jobs cannot be routed within capacities, shifts, or time windows */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Road routing data is unavailable */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Solver did not find a feasible plan before maxRuntimeMs */
            504: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
}
